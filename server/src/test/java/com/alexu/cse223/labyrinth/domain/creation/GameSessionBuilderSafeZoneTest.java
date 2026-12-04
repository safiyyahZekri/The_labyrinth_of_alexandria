package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.RandomWalkStrategy;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Tests for the enemy safe zone around the entrance in {@link GameSessionBuilder}. */
class GameSessionBuilderSafeZoneTest {

    /** Only three floor cells, all within 3 steps of the entrance: no room for a safe zone. */
    private static final Maze TINY = HardCodedMazes.fromRows("tiny",
            "########",
            "#S...E##",
            "########",
            "########",
            "########",
            "########",
            "########",
            "########");

    private GameSessionBuilder builder(Maze maze, long seed) {
        return new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(maze)
                .level("EASY", new RandomWalkStrategy())
                .seed(seed);
    }

    @Test
    void enemiesStartAtLeastTheDefaultDistanceFromTheEntrance() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        for (long seed = 0; seed < 100; seed++) {
            GameSession session = builder(maze, seed).enemyCount(3).build();
            for (Enemy enemy : session.getEnemies()) {
                int distance = enemy.getPosition().manhattanDistance(maze.getEntrance());
                assertTrue(distance >= GameSessionBuilder.DEFAULT_SAFE_DISTANCE,
                        "seed " + seed + " put an enemy " + distance + " steps from the entrance");
            }
        }
    }

    @Test
    void aCustomSafeDistanceIsRespected() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        for (long seed = 0; seed < 50; seed++) {
            GameSession session = builder(maze, seed).safeDistance(8).build();
            for (Enemy enemy : session.getEnemies()) {
                assertTrue(enemy.getPosition().manhattanDistance(maze.getEntrance()) >= 8, "seed " + seed);
            }
        }
    }

    @Test
    void aMazeTooSmallForTheSafeZoneIsStillPlayable() {
        GameSession session = builder(TINY, 1).enemyCount(2).build();

        assertEquals(2, session.getEnemies().size());
        for (Enemy enemy : session.getEnemies()) {
            assertFalse(enemy.getPosition().equals(TINY.getEntrance()));
        }
    }

    @Test
    void noGemIsPlacedOnAnEnemy() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        for (long seed = 0; seed < 100; seed++) {
            GameSession session = builder(maze, seed).enemyCount(3).gemRate(1.0).maxGems(3).build();
            Set<Position> taken = new HashSet<>();
            for (Enemy enemy : session.getEnemies()) {
                assertTrue(taken.add(enemy.getPosition()), "seed " + seed);
            }
            for (Gem gem : session.getGems()) {
                assertTrue(taken.add(gem.getPosition()), "seed " + seed + " put two things on " + gem.getPosition());
            }
        }
    }

    @Test
    void theSameSeedGivesTheSameEnemies() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        GameSession first = builder(maze, 7).build();
        GameSession second = builder(maze, 7).build();

        assertEquals(first.getEnemies().get(0).getPosition(), second.getEnemies().get(0).getPosition());
        assertEquals(first.getEnemies().get(1).getPosition(), second.getEnemies().get(1).getPosition());
    }

    @Test
    void rejectsANegativeSafeDistance() {
        assertThrows(IllegalArgumentException.class,
                () -> new GameSessionBuilder(new StandardInhabitantFactory()).safeDistance(-1));
    }
}
