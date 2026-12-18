package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.adapter.MazeDirectory;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.repository.GameRegistry;
import java.nio.file.Path;
import java.util.List;

/**
 * Writes the seed file ({@link HardSeedFile}) before deployment, so the server finds its HARD seeds
 * ready instead of searching for them. Run it from the {@code server/} folder after changing a
 * maze, adding one, or changing how HARD games are set up:
 *
 * <pre>
 * ./mvnw compile spring-boot:run -Dspring-boot.run.main-class=com.alexu.cse223.labyrinth.facade.PrepareHardSeeds
 * </pre>
 *
 * <p>Arguments, all optional: seeds per maze (30), maze folder ({@code mazes}), seed file
 * ({@code hard-seeds.txt}). Seeds already in the file for an unchanged maze are kept, so only new
 * or changed mazes are searched. Mazes are prepared in parallel.
 */
public final class PrepareHardSeeds {

    private PrepareHardSeeds() {
    }

    /**
     * Prepares the seeds and writes the file.
     *
     * @param args seeds per maze, maze folder, seed file; all optional
     */
    public static void main(String[] args) {
        int seedsPerMaze = args.length > 0 ? Integer.parseInt(args[0]) : 30;
        Path mazeFolder = Path.of(args.length > 1 ? args[1] : "mazes");
        Path seedFile = Path.of(args.length > 2 ? args[2] : "hard-seeds.txt");

        GameRegistry registry = GameRegistry.getInstance();
        registry.loadMazes(MazeDirectory.sourcesIn(mazeFolder));
        GameFacade facade = new GameFacade(registry, new StrategyRegistry(), new StandardInhabitantFactory());

        int kept = HardSeedFile.read(seedFile).stream().mapToInt(facade::useHardSeeds).sum();
        System.out.println("Kept " + kept + " seeds from " + seedFile.toAbsolutePath());

        long start = System.nanoTime();
        List<Maze> mazes = registry.allMazes();
        mazes.parallelStream().forEach(maze -> {
            int added = facade.prepareHardSeeds(maze.getId(), seedsPerMaze);
            if (added > 0) {
                System.out.println("  " + maze.getId() + ": " + added + " new seeds");
            }
        });
        HardSeedFile.write(seedFile, facade.hardSeedEntries());
        System.out.printf("Wrote %d mazes x %d seeds to %s in %d s%n", mazes.size(), seedsPerMaze,
                seedFile.toAbsolutePath(), (System.nanoTime() - start) / 1_000_000_000);
    }
}
