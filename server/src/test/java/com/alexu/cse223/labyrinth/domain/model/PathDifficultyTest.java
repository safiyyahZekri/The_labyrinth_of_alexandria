package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PathDifficultyTest {

    private static final String WALLS = "##########";

    private static PathDifficulty of(String... rows) {
        return PathDifficulty.of(HardCodedMazes.fromRows("test", rows));
    }

    @Test
    void aStraightCorridorHasOnlyItsLength() {
        PathDifficulty d = of(WALLS, "#S......E#", WALLS, WALLS, WALLS, WALLS, WALLS, WALLS);

        assertEquals(7, d.steps());
        assertEquals(0, d.sideOpenings());
        assertEquals(7, d.score());
    }

    @Test
    void everyWrongTurnAlongTheRouteCountsTwice() {
        // Two dead ends hang off the corridor, at x = 3 and x = 6.
        PathDifficulty d = of(WALLS, "#S......E#", "###.##.###", WALLS, WALLS, WALLS, WALLS, WALLS);

        assertEquals(7, d.steps());
        assertEquals(2, d.sideOpenings());
        assertEquals(7 + 2 * 2, d.score());
    }

    @Test
    void aWellIsNotAWrongTurn() {
        // The well below x = 3 costs a life, so it is not counted as a way to go.
        PathDifficulty d = of(WALLS, "#S......E#", "###W######", WALLS, WALLS, WALLS, WALLS, WALLS);

        assertEquals(0, d.sideOpenings());
    }

    @Test
    void theRouteGoesToTheNearestExit() {
        PathDifficulty d = of(WALLS, "#E..S...E#", WALLS, WALLS, WALLS, WALLS, WALLS, WALLS);

        assertEquals(3, d.steps());
        // On the way left, the corridor to the other exit is the one wrong turn (at the entrance).
        assertEquals(1, d.sideOpenings());
    }

    @Test
    void aLoopholeCarriesTheRouteToItsPartner() {
        // Stepping onto the loophole at (2, 1) lands on (6, 3), next to the exit: 2 moves in all.
        PathDifficulty d = of(WALLS, "#S1#######", "#.########", "#....#1E.#",
                WALLS, WALLS, WALLS, WALLS);

        assertEquals(2, d.steps());
    }

    @Test
    void theShippedMazesAreRankedByTheirScore() {
        PathDifficulty first = PathDifficulty.of(HardCodedMazes.load(HardCodedMazes.CATACOMB_1));
        PathDifficulty second = PathDifficulty.of(HardCodedMazes.load(HardCodedMazes.CATACOMB_2));

        assertEquals(17 + 2 * 4, first.score());
        assertEquals(13 + 2 * 7, second.score());
        assertTrue(first.score() < second.score());
    }

    @Test
    void aMazeWhoseExitCannotBeReachedIsRejected() {
        // Built directly (no loader), so the exit behind the wall is not caught by MazeValidator.
        CellType[][] layout = new CellType[8][8];
        for (CellType[] row : layout) {
            java.util.Arrays.fill(row, CellType.WALL);
        }
        layout[1][1] = CellType.ENTRANCE;
        layout[1][3] = CellType.EXIT;
        Map<Position, Position> noLoopholes = new HashMap<>();
        Maze maze = new Maze("walled-off", layout, noLoopholes);

        assertThrows(InvalidMazeException.class, () -> PathDifficulty.of(maze));
    }
}
