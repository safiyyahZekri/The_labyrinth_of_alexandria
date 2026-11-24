package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.InvalidMazeException;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.MazeValidator;
import com.alexu.cse223.labyrinth.domain.model.Position;

import java.util.List;
import org.junit.jupiter.api.Test;

class HardCodedMazesTest {

    private static final String W = "########";

    @Test
    void atLeastTwoMazesShipAndEveryOneLoadsAndIsWinnable() {
        List<String> ids = HardCodedMazes.availableIds();
        assertTrue(ids.size() >= 2, "the assignment requires at least two mazes");
        assertTrue(ids.contains(HardCodedMazes.CATACOMB_1));
        assertTrue(ids.contains(HardCodedMazes.CATACOMB_2));
        for (String id : ids) {
            Maze m = HardCodedMazes.load(id);
            assertEquals(id, m.getId());
            assertTrue(MazeValidator.allExitsReachable(m), id + " must be winnable");
        }
    }

    @Test
    void catacomb1HasTheExpectedLayout() {
        Maze m = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        assertEquals(12, m.getWidth());
        assertEquals(10, m.getHeight());
        assertEquals(new Position(1, 1), m.getEntrance());
        assertEquals(List.of(new Position(10, 7)), m.getExits());
        assertEquals(CellType.WELL, m.cellAt(new Position(5, 7)).type());
    }

    @Test
    void catacomb2HasTwoExitsAWellAndIsOnlyWinnableThroughItsLoophole() {
        Maze m = HardCodedMazes.load(HardCodedMazes.CATACOMB_2);
        assertEquals(14, m.getWidth());
        assertEquals(10, m.getHeight());
        assertEquals(new Position(1, 1), m.getEntrance());
        assertEquals(List.of(new Position(12, 1), new Position(12, 8)), m.getExits());
        assertEquals(new Position(7, 3), m.partnerOf(new Position(1, 7)));
        assertEquals(CellType.WELL, m.cellAt(new Position(10, 6)).type());
        assertTrue(MazeValidator.reachableFromEntrance(m).contains(new Position(8, 3)),
                "the right half is reached via the loophole");
    }

    @Test
    void eachLoadGivesANewInstance() {
        assertNotSame(HardCodedMazes.load(HardCodedMazes.CATACOMB_1), HardCodedMazes.load(HardCodedMazes.CATACOMB_1));
    }

    @Test
    void availableIdsCannotBeModifiedFromOutside() {
        assertThrows(UnsupportedOperationException.class, () -> HardCodedMazes.availableIds().add("x"));
    }

    @Test
    void theWellInCatacomb1IsNeverCountedAsReachable() {
        Maze m = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        assertFalse(MazeValidator.reachableFromEntrance(m).contains(new Position(5, 7)));
    }

    @Test
    void unknownIdThrowsMazeNotFound() {
        MazeNotFoundException e = assertThrows(MazeNotFoundException.class, () -> HardCodedMazes.load("nope"));
        assertTrue(e.getMessage().contains("nope"));
    }

    @Test
    void parserRejectsBadText() {
        assertThrows(InvalidMazeException.class, () -> HardCodedMazes.fromRows("x"), "no rows");
        assertThrows(InvalidMazeException.class,
                () -> HardCodedMazes.fromRows("x", W, "#S....E#", "#.....#", W, W, W, W, W), "ragged rows");
        assertThrows(InvalidMazeException.class,
                () -> HardCodedMazes.fromRows("x", W, "#S..?.E#", W, W, W, W, W, W), "unknown character");
        assertThrows(InvalidMazeException.class,
                () -> HardCodedMazes.fromRows("x", W, "#S.1..E#", W, W, W, W, W, W), "loophole digit used once");
        assertThrows(InvalidMazeException.class,
                () -> HardCodedMazes.fromRows("x", W, "#S.111E#", W, W, W, W, W, W), "loophole digit used three times");
    }

    @Test
    void loaderRefusesAnUnwinnableMaze() {
        assertThrows(InvalidMazeException.class,
                () -> HardCodedMazes.fromRows("bad", W, "#S.#..E#", W, W, W, W, W, W));
    }

    @Test
    void parserAcceptsAMinimalValidMaze() {
        Maze m = HardCodedMazes.fromRows("min", W, "#S....E#", W, W, W, W, W, W);
        assertEquals(new Position(1, 1), m.getEntrance());
        assertEquals(List.of(new Position(6, 1)), m.getExits());
    }
}