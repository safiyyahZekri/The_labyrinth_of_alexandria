package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Tests for the enemy rule kept in one place: {@link Maze#isEnterableByEnemy(Position, Position)}
 * and {@link Maze#enemyNeighbours(Position, Position)}.
 */
class MazeEnemyRuleTest {

    /** S entrance (1,1), W well (4,1), loophole pair (2,2) and (3,4), E exit (6,5). */
    private static final Maze MAZE = HardCodedMazes.fromRows("rules",
            "########",
            "#S..W..#",
            "#.1....#",
            "#......#",
            "#..1...#",
            "#.....E#",
            "#......#",
            "########");

    private static final Position ENTRANCE = new Position(1, 1);
    private static final Position WELL = new Position(4, 1);
    private static final Position LOOPHOLE = new Position(2, 2);
    private static final Position FLOOR = new Position(2, 1);
    private static final Position EXIT = new Position(6, 5);
    private static final Position HERO_ELSEWHERE = new Position(5, 3);

    @Test
    void floorAndExitMayBeEntered() {
        assertTrue(MAZE.isEnterableByEnemy(FLOOR, HERO_ELSEWHERE));
        assertTrue(MAZE.isEnterableByEnemy(EXIT, HERO_ELSEWHERE));
    }

    @Test
    void wallsAndCellsOutsideTheMazeMayNotBeEntered() {
        assertFalse(MAZE.isEnterableByEnemy(new Position(0, 0), HERO_ELSEWHERE));
        assertFalse(MAZE.isEnterableByEnemy(new Position(-1, 1), HERO_ELSEWHERE));
    }

    @Test
    void aWellMayNotBeEntered() {
        assertFalse(MAZE.isEnterableByEnemy(WELL, HERO_ELSEWHERE));
    }

    @Test
    void theEntranceMayNotBeEnteredEvenWhileTheHeroStandsOnIt() {
        assertFalse(MAZE.isEnterableByEnemy(ENTRANCE, HERO_ELSEWHERE));
        assertFalse(MAZE.isEnterableByEnemy(ENTRANCE, ENTRANCE));
    }

    @Test
    void aLoopholeMayOnlyBeEnteredWhenTheHeroStandsOnIt() {
        assertFalse(MAZE.isEnterableByEnemy(LOOPHOLE, HERO_ELSEWHERE));
        assertFalse(MAZE.isEnterableByEnemy(LOOPHOLE, null));
        assertTrue(MAZE.isEnterableByEnemy(LOOPHOLE, LOOPHOLE));
    }

    @Test
    void anUnknownHeroIsAllowed() {
        assertTrue(MAZE.isEnterableByEnemy(FLOOR, null));
    }

    @Test
    void enemyNeighboursLeaveOutForbiddenCellsAndKeepTheFixedOrder() {
        // From (2,1): UP is a wall, DOWN a loophole, LEFT the entrance, RIGHT floor.
        assertEquals(List.of(new Position(3, 1)), MAZE.enemyNeighbours(FLOOR, HERO_ELSEWHERE));
        // With the hero on the loophole, it is allowed and comes first (DOWN before RIGHT).
        assertEquals(List.of(LOOPHOLE, new Position(3, 1)), MAZE.enemyNeighbours(FLOOR, LOOPHOLE));
    }

    @Test
    void enemyNeighboursAreAlwaysASubsetOfTheHerosNeighbours() {
        for (int y = 0; y < MAZE.getHeight(); y++) {
            for (int x = 0; x < MAZE.getWidth(); x++) {
                Position p = new Position(x, y);
                assertTrue(MAZE.neighbours(p).containsAll(MAZE.enemyNeighbours(p, HERO_ELSEWHERE)), "at " + p);
            }
        }
    }

    @Test
    void rejectsAMissingPosition() {
        assertThrows(NullPointerException.class, () -> MAZE.isEnterableByEnemy(null, HERO_ELSEWHERE));
        assertThrows(NullPointerException.class, () -> MAZE.enemyNeighbours(null, HERO_ELSEWHERE));
    }
}
