package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.MazeValidator;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.RandomWalkStrategy;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Enemies never start where they would cut the hero off from every exit ({@link GameSessionBuilder}). */
class GameSessionBuilderSpawnRouteTest {

    private static final String WALLS = "##########";

    /** Two routes that share no cell; one enemy on each would block the game. */
    private static final Maze RING = HardCodedMazes.fromRows("ring",
            WALLS,
            "#S.......#",
            "#.######.#",
            "#.######.#",
            "#.######.#",
            "#.######.#",
            "#.......E#",
            WALLS);

    /** One corridor to the exit, and a dead-end pocket off it where enemies cannot block anything. */
    private static final Maze CORRIDOR_AND_POCKET = HardCodedMazes.fromRows("pocket",
            WALLS,
            "#S......E#",
            "######.###",
            "######.###",
            "######.###",
            WALLS, WALLS, WALLS);

    /** Only one corridor: every cell an enemy may start on blocks it. */
    private static final Maze CORRIDOR = HardCodedMazes.fromRows("corridor",
            WALLS,
            "#S......E#",
            WALLS, WALLS, WALLS, WALLS, WALLS, WALLS);

    private static GameSession build(Maze maze, long seed, int enemies) {
        return new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(maze)
                .level("EASY", new RandomWalkStrategy())
                .seed(seed)
                .enemyCount(enemies)
                .build();
    }

    private static Set<Position> enemyCells(GameSession session) {
        Set<Position> cells = new HashSet<>();
        for (Enemy enemy : session.getEnemies()) {
            cells.add(enemy.getPosition());
        }
        return cells;
    }

    @Test
    void twoEnemiesNeverBlockBothRoutesOfARing() {
        for (long seed = 0; seed < 300; seed++) {
            GameSession session = build(RING, seed, 2);
            assertTrue(MazeValidator.anyExitReachableAvoiding(RING, enemyCells(session)), "seed " + seed);
        }
    }

    @Test
    void enemiesStartInThePocketRatherThanInTheOnlyCorridor() {
        Set<Position> pocket = Set.of(new Position(6, 2), new Position(6, 3), new Position(6, 4));
        for (long seed = 0; seed < 100; seed++) {
            Set<Position> cells = enemyCells(build(CORRIDOR_AND_POCKET, seed, 2));
            assertTrue(pocket.containsAll(cells), "seed " + seed + " put an enemy at " + cells);
        }
    }

    @Test
    void aMazeWithASingleRouteStillGetsItsEnemies() {
        GameSession session = build(CORRIDOR, 3, 2);

        assertEquals(2, session.getEnemies().size());
        assertEquals(Set.of(new Position(6, 1), new Position(7, 1)), enemyCells(session),
                "the only cells outside the safe zone");
    }

    @Test
    void theSameSeedStillGivesTheSamePlacement() {
        for (long seed = 0; seed < 20; seed++) {
            List<Position> first = new ArrayList<>();
            build(RING, seed, 2).getEnemies().forEach(e -> first.add(e.getPosition()));
            List<Position> second = new ArrayList<>();
            build(RING, seed, 2).getEnemies().forEach(e -> second.add(e.getPosition()));
            assertEquals(first, second, "seed " + seed);
        }
    }

    @Test
    void noShippedMazeEverStartsBlocked() {
        List<Maze> mazes = new ArrayList<>();
        HardCodedMazes.availableIds().forEach(id -> mazes.add(HardCodedMazes.load(id)));
        // Tests run from the server folder, the same folder the game server runs from.
        com.alexu.cse223.labyrinth.adapter.MazeDirectory.sourcesIn(Path.of("mazes"))
                .forEach(source -> mazes.add(source.load()));

        for (Maze maze : mazes) { // 2 enemies, as in every game the facade starts
            for (long seed = 0; seed < 300; seed++) {
                Set<Position> cells = enemyCells(build(maze, seed, 2));
                assertTrue(MazeValidator.anyExitReachableAvoiding(maze, cells), maze.getId() + " seed " + seed);
            }
        }
    }
}
