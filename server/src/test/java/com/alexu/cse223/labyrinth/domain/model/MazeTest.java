package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class MazeTest {

    /** A small valid 8x8 maze: entrance (1,1), exit (6,5), well (3,3). */
    private static final String[] OPEN = {
        "########",
        "#S.....#",
        "#......#",
        "#..W...#",
        "#......#",
        "#.....E#",
        "#......#",
        "########"
    };

    private static Maze open() {
        return HardCodedMazes.fromRows("open", OPEN);
    }

    @Test
    void reportsSizeEntranceAndExits() {
        Maze m = open();
        assertEquals(8, m.getWidth());
        assertEquals(8, m.getHeight());
        assertEquals(new Position(1, 1), m.getEntrance());
        assertEquals(List.of(new Position(6, 5)), m.getExits());
        assertEquals("open", m.getId());
    }

    @Test
    void cellAtReturnsTheRightTerrain() {
        Maze m = open();
        assertEquals(CellType.ENTRANCE, m.cellAt(new Position(1, 1)).type());
        assertEquals(CellType.WELL, m.cellAt(new Position(3, 3)).type());
        assertEquals(CellType.WALL, m.cellAt(new Position(0, 0)).type());
        assertEquals(new Position(3, 3), m.cellAt(new Position(3, 3)).position());
    }

    @Test
    void cellAtOutsideThrows() {
        Maze m = open();
        assertThrows(IllegalArgumentException.class, () -> m.cellAt(new Position(8, 0)));
        assertThrows(IllegalArgumentException.class, () -> m.cellAt(new Position(0, -1)));
    }

    @Test
    void isInsideCoversAllFourEdges() {
        Maze m = open();
        assertTrue(m.isInside(new Position(0, 0)));
        assertTrue(m.isInside(new Position(7, 7)));
        assertFalse(m.isInside(new Position(-1, 3)));
        assertFalse(m.isInside(new Position(8, 3)));
        assertFalse(m.isInside(new Position(3, -1)));
        assertFalse(m.isInside(new Position(3, 8)));
    }

    @Test
    void walkableMeansInsideAndNotWall() {
        Maze m = open();
        assertTrue(m.isWalkable(new Position(2, 2)));
        assertTrue(m.isWalkable(new Position(3, 3)), "a well can be entered by the hero");
        assertFalse(m.isWalkable(new Position(0, 0)), "wall");
        assertFalse(m.isWalkable(new Position(-1, 1)), "off the grid");
    }

    @Test
    void neighboursComeInFixedOrderAndSkipWalls() {
        Maze m = open();
        // From the entrance (1,1): UP and LEFT are walls.
        assertEquals(List.of(new Position(1, 2), new Position(2, 1)), m.neighbours(new Position(1, 1)));
        // In the open middle all four are walkable, in the order UP, DOWN, LEFT, RIGHT.
        assertEquals(
                List.of(new Position(4, 3), new Position(4, 5), new Position(3, 4), new Position(5, 4)),
                m.neighbours(new Position(4, 4)));
    }

    @Test
    void partnerOfWorksBothWaysAndRejectsNonLoopholes() {
        Maze m = HardCodedMazes.load(HardCodedMazes.CATACOMB_2);
        Position a = new Position(1, 7);
        Position b = new Position(7, 3);
        assertEquals(b, m.partnerOf(a));
        assertEquals(a, m.partnerOf(b));
        assertThrows(IllegalArgumentException.class, () -> m.partnerOf(new Position(1, 1)));
    }

    @Test
    void neighboursOfABorderCellNeverLeaveTheGrid() {
        // (0,0) is a wall corner whose only grid neighbours are walls; the off-grid ones must not appear.
        assertEquals(List.of(), open().neighbours(new Position(0, 0)));
    }

    @Test
    void exitListCannotBeModifiedFromOutside() {
        Maze m = open();
        assertThrows(UnsupportedOperationException.class, () -> m.getExits().add(new Position(2, 2)));
    }

    // ---- structural rules enforced by the constructor ----

    private static CellType[][] grid(int width, int height, CellType fill) {
        CellType[][] g = new CellType[height][width];
        for (CellType[] row : g) {
            Arrays.fill(row, fill);
        }
        return g;
    }

    @Test
    void rejectsTooSmallAndTooLargeMazes() {
        assertThrows(InvalidMazeException.class, () -> new Maze("t", grid(7, 8, CellType.WALL), Map.of()), "width 7");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", grid(41, 8, CellType.WALL), Map.of()), "width 41");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", grid(8, 7, CellType.WALL), Map.of()), "height 7");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", grid(8, 41, CellType.WALL), Map.of()), "height 41");
    }

    @Test
    void acceptsTheExtremeSizes() {
        for (int size : new int[] {Maze.MIN_SIZE, Maze.MAX_SIZE}) {
            CellType[][] g = grid(size, size, CellType.FLOOR);
            g[1][1] = CellType.ENTRANCE;
            g[2][2] = CellType.EXIT;
            Maze m = new Maze("size" + size, g, Map.of());
            assertEquals(size, m.getWidth());
            assertEquals(size, m.getHeight());
        }
    }

    @Test
    void rejectsRaggedGrid() {
        CellType[][] g = grid(8, 8, CellType.FLOOR);
        g[3] = new CellType[5];
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of()));
    }

    @Test
    void rejectsMissingOrDuplicateEntrance() {
        CellType[][] none = grid(8, 8, CellType.FLOOR);
        none[1][1] = CellType.EXIT;
        assertThrows(InvalidMazeException.class, () -> new Maze("t", none, Map.of()));

        CellType[][] two = grid(8, 8, CellType.FLOOR);
        two[1][1] = CellType.ENTRANCE;
        two[2][2] = CellType.ENTRANCE;
        two[6][6] = CellType.EXIT;
        assertThrows(InvalidMazeException.class, () -> new Maze("t", two, Map.of()));
    }

    @Test
    void rejectsMazeWithoutExit() {
        CellType[][] g = grid(8, 8, CellType.FLOOR);
        g[1][1] = CellType.ENTRANCE;
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of()));
    }

    @Test
    void rejectsBadLoopholePairingAndAcceptsGoodOne() {
        CellType[][] g = grid(8, 8, CellType.FLOOR);
        g[1][1] = CellType.ENTRANCE;
        g[6][6] = CellType.EXIT;
        g[3][3] = CellType.LOOPHOLE;
        g[4][4] = CellType.LOOPHOLE;
        Position a = new Position(3, 3);
        Position b = new Position(4, 4);
        Position floor = new Position(5, 5);

        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of()), "no pairing at all");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(a, b)), "one direction only");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(a, a, b, b)), "paired with itself");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(a, floor, floor, a)),
                "partner is not a loophole cell");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(a, b, b, a, floor, floor)),
                "pairing mentions a cell that is not a loophole");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(b, a, floor, b)),
                "a loophole cell is missing from the pairing");
        assertThrows(InvalidMazeException.class, () -> new Maze("t", g, Map.of(a, b, b, b)),
                "a to b but b does not point back to a");

        Maze good = new Maze("t", g, Map.of(a, b, b, a));
        assertEquals(b, good.partnerOf(a));
    }

    @Test
    void mazeIsNotAffectedByLaterChangesToTheInputArray() {
        CellType[][] g = grid(8, 8, CellType.FLOOR);
        g[1][1] = CellType.ENTRANCE;
        g[6][6] = CellType.EXIT;
        Maze m = new Maze("t", g, Map.of());
        g[3][3] = CellType.WALL;
        assertEquals(CellType.FLOOR, m.cellAt(new Position(3, 3)).type());
    }
}
