package com.alexu.cse223.labyrinth.config;

import com.alexu.cse223.labyrinth.adapter.MazeDirectory;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.facade.HardSeedFile;
import com.alexu.cse223.labyrinth.repository.GameRegistry;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Wires the game's objects together for Spring. The domain classes stay free of Spring
 * annotations; this is the only place that knows how they are assembled.
 */
@Configuration
public class GameConfig {

    /**
     * Creates the configuration. Spring creates it at start-up and calls its {@code @Bean} methods
     * to build the shared objects.
     */
    public GameConfig() {
        // nothing to set up
    }

    private static final Logger LOG = LoggerFactory.getLogger(GameConfig.class);

    /**
     * The singleton registry is handed to Spring, so everyone shares the same games. Before it
     * is handed over, every maze file in the maze folder is loaded into it through its adapter,
     * next to the built-in mazes the registry already has.
     *
     * @param mazeFolder the folder with the maze files; {@code mazes} (relative to the folder
     *                   the server is started from, i.e. {@code server/}) unless the property
     *                   {@code labyrinth.mazes-dir} says otherwise
     * @return the shared repository
     * @throws com.alexu.cse223.labyrinth.domain.model.InvalidMazeException if a maze file is
     *         broken, so a bad file stops the server at start-up instead of during a game
     */
    @Bean
    public GameRepository gameRepository(@Value("${labyrinth.mazes-dir:mazes}") String mazeFolder) {
        GameRegistry registry = GameRegistry.getInstance();
        Path folder = Path.of(mazeFolder);
        List<MazeSource> sources = MazeDirectory.sourcesIn(folder);
        if (sources.isEmpty()) {
            LOG.warn("No maze files found in {}; only the built-in mazes are available. "
                    + "Start the server from the server/ folder.", folder.toAbsolutePath());
        }
        registry.loadMazes(sources);
        return registry;
    }

    /**
     * The factory that creates enemies and gems.
     *
     * @return a new {@link StandardInhabitantFactory}
     */
    @Bean
    public InhabitantFactory inhabitantFactory() {
        return new StandardInhabitantFactory();
    }

    /**
     * The levels and their enemy strategies (EASY, MEDIUM, HARD are registered by the
     * no-argument constructor).
     *
     * @return a new registry with the built-in levels
     */
    @Bean
    public StrategyRegistry strategyRegistry() {
        return new StrategyRegistry();
    }

    /**
     * The single entry point the controllers use.
     *
     * @param repository where games and mazes are kept
     * @param strategies the levels
     * @param factory    creates enemies and gems
     * @return the facade
     */
    @Bean
    public GameFacade gameFacade(GameRepository repository,
                                 StrategyRegistry strategies,
                                 InhabitantFactory factory) {
        return new GameFacade(repository, strategies, factory);
    }

    /**
     * Once the server is up, makes HARD games start at once. First it reads the seeds prepared
     * before deployment from the seed file ({@link HardSeedFile}, written by
     * {@link com.alexu.cse223.labyrinth.facade.PrepareHardSeeds}): that takes milliseconds, and
     * no search runs. Then, only for mazes the file does not cover (a maze added or edited since),
     * it prepares seeds on a low-priority background thread (see
     * {@link GameFacade#prepareHardSeeds(int)}), one seed per maze per round, so every maze soon
     * has one. Until a maze has a seed, a HARD game on it is checked while the player waits.
     *
     * @param facade       the facade that keeps the prepared seeds
     * @param seedsPerMaze how many HARD seeds every maze should have; {@code 30} unless the property
     *                     {@code labyrinth.hard-seeds-per-maze} says otherwise. 0 turns the
     *                     background preparation off (the file is still read)
     * @param seedFile     the seed file; {@code hard-seeds.txt} (relative to {@code server/})
     *                     unless the property {@code labyrinth.hard-seeds-file} says otherwise. A
     *                     missing file only means everything is prepared in the background
     * @return the runner Spring calls at start-up
     */
    @Bean
    public ApplicationRunner hardSeedWarmUp(GameFacade facade,
                                            @Value("${labyrinth.hard-seeds-per-maze:30}") int seedsPerMaze,
                                            @Value("${labyrinth.hard-seeds-file:hard-seeds.txt}") String seedFile) {
        return args -> {
            long start = System.nanoTime();
            int used = 0;
            for (HardSeedFile.Entry entry : HardSeedFile.read(Path.of(seedFile))) {
                int n = facade.useHardSeeds(entry);
                if (n == 0) {
                    LOG.warn("Ignored the prepared HARD seeds of '{}': the maze is gone or was changed", entry.mazeId());
                }
                used += n;
            }
            LOG.info("Read {} prepared HARD seeds from {} in {} ms", used, seedFile, (System.nanoTime() - start) / 1_000_000);
            if (seedsPerMaze <= 0) {
                return;
            }
            Thread warmUp = new Thread(() -> {
                long begun = System.nanoTime();
                int added = 0;
                for (int round = 1; round <= seedsPerMaze && !Thread.currentThread().isInterrupted(); round++) {
                    added += facade.prepareHardSeeds(round);
                }
                if (added > 0) {
                    LOG.info("Prepared {} more HARD seeds in {} s; run PrepareHardSeeds to ship them",
                            added, (System.nanoTime() - begun) / 1_000_000_000);
                }
            }, "hard-seed-warm-up");
            warmUp.setDaemon(true);
            warmUp.setPriority(Thread.MIN_PRIORITY);
            warmUp.start();
        };
    }
}
