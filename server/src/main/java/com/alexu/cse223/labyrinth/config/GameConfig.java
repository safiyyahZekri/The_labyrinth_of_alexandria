package com.alexu.cse223.labyrinth.config;

import com.alexu.cse223.labyrinth.adapter.MazeDirectory;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.GameFacade;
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
     * Once the server is up, prepares HARD games on a background thread (see
     * {@link GameFacade#prepareHardSeeds(int)}), so a player who picks HARD does not wait for the
     * winnable-start check. It goes in rounds, one seed per maze per round, so every maze has a
     * prepared seed within seconds; until then a HARD game is checked while the player waits, as
     * before. The thread is a low-priority daemon, so it never keeps the server from stopping.
     *
     * @param facade       the facade that keeps the prepared seeds
     * @param seedsPerMaze how many HARD seeds to prepare per maze; {@code 30} unless the property
     *                     {@code labyrinth.hard-seeds-per-maze} says otherwise. 0 turns it off
     * @return the runner Spring calls at start-up
     */
    @Bean
    public ApplicationRunner hardSeedWarmUp(GameFacade facade,
                                            @Value("${labyrinth.hard-seeds-per-maze:30}") int seedsPerMaze) {
        return args -> {
            if (seedsPerMaze <= 0) {
                return;
            }
            Thread warmUp = new Thread(() -> {
                long start = System.nanoTime();
                for (int round = 1; round <= seedsPerMaze && !Thread.currentThread().isInterrupted(); round++) {
                    facade.prepareHardSeeds(round);
                    if (round == 1) {
                        LOG.info("Every maze has a prepared HARD seed after {} ms", (System.nanoTime() - start) / 1_000_000);
                    }
                }
                LOG.info("Prepared {} HARD seeds per maze in {} s", seedsPerMaze, (System.nanoTime() - start) / 1_000_000_000);
            }, "hard-seed-warm-up");
            warmUp.setDaemon(true);
            warmUp.setPriority(Thread.MIN_PRIORITY);
            warmUp.start();
        };
    }
}
