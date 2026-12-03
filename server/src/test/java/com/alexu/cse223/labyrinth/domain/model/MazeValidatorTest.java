package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * The loader refuses unwinnable mazes, so to test the BFS on them these tests build the
 * {@link Maze} directly from text, skipping the loader's reachability check.
 */
class MazeValidatorTest {

    private static final String W = "########";

    /** Builds a maze from text without running the reachability check. */
    private static Maze unchecked(String... rows) {
        CellType[][] layout = new CellType[rows.length][];
        Map<Character, List<Position>> loopholes = new HashMap<>();
        for (int y = 0; y < rows.length; y++) {
            layout[y] = new CellType[rows[y].length()];
            for (int x = 0; x < rows[y].length(); x++) {
                char c = rows[y].charAt(x);
                layout[y][x] = switch (c) {
                    case '#' -> CellType.WALL;
                    case '.' -> CellType.FLOOR;
                    case 'S' -> CellType.ENTRANCE;
                    case 'E' -> CellType.EXIT;
                    case 'W' -> CellType.WELL;
                    default -> CellType.LOOPHOLE; // a digit
                };
                if (layout[y][x] == CellType.LOOPHOLE) {
                    loopholes.computeIfAbsent(c, k -> new ArrayList<>()).add(new Position(x, y));
                }
            }
        }
        Map<Position, Position> pairs = new HashMap<>();
        for (List<Position> ends : loopholes.values()) {
            pairs.put(ends.get(0), ends.get(1));
            pairs.put(ends.get(1), ends.get(0));
        }
        return new Maze("test", layout, pairs);
    }

    @Test
    void openCorridorReachesTheExit() {
        Maze m = unchecked(W, "#S....E#", W, W, W, W, W, W);
        assertTrue(MazeValidator.allExitsReachable(m));
        Set<Position> reached = MazeValidator.reachableFromEntrance(m);
        assertTrue(reached.contains(new Position(1, 1)), "the entrance itself counts as reached");
        assertTrue(reached.contains(new Position(6, 1)));
        assertEquals(6, reached.size());
        assertDoesNotThrow(() -> MazeValidator.requireAllExitsReachable(m));
    }

    @Test
    void wallBetweenEntranceAndExitIsRejectedAndNamesTheExit() {
        Maze m = unchecked(W, "#S.#..E#", W, W, W, W, W, W);
        assertFalse(MazeValidator.allExitsReachable(m));
        InvalidMazeException e = assertThrows(InvalidMazeException.class,
                () -> MazeValidator.requireAllExitsReachable(m));
        assertTrue(e.getMessage().contains("x=6, y=1"), e.getMessage());
    }

    @Test
    void aWellInASingleWidthCorridorBlocksThePath() {
        assertFalse(MazeValidator.allExitsReachable(unchecked(W, "#S.W..E#", W, W, W, W, W, W)));
        assertTrue(MazeValidator.allExitsReachable(unchecked(W, "#S....E#", W, W, W, W, W, W)));
    }

    @Test
    void aWellDoesNotBlockWhenThereIsADetour() {
        Maze detour = unchecked(W, "#S.W..E#", "#.....##", W, W, W, W, W);
        assertTrue(MazeValidator.allExitsReachable(detour));
        assertFalse(MazeValidator.reachableFromEntrance(detour).contains(new Position(3, 1)),
                "the well cell itself is never counted as reached");
    }

    @Test
    void aLoopholeBridgesTwoOtherwiseSeparatedRegions() {
        Maze bridged = unchecked(
                W,
                "#S..#..#",
                "#..1#1.#",
                "#...#..#",
                "#...#..#",
                "#...#.E#",
                "#...#..#",
                W);
        assertTrue(MazeValidator.allExitsReachable(bridged));
        assertTrue(MazeValidator.reachableFromEntrance(bridged).contains(new Position(5, 2)),
                "arriving at a loophole also reaches its partner");

        Maze separated = unchecked(
                W,
                "#S..#..#",
                "#..##..#",
                "#...#..#",
                "#...#..#",
                "#...#.E#",
                "#...#..#",
                W);
        assertFalse(MazeValidator.allExitsReachable(separated), "without the loophole the exit is cut off");
    }

    @Test
    void everyExitMustBeReachableNotJustOne() {
        Maze m = unchecked(W, "#S..E#E#", W, W, W, W, W, W);
        assertFalse(MazeValidator.allExitsReachable(m));
        assertThrows(InvalidMazeException.class, () -> MazeValidator.requireAllExitsReachable(m));
    }
}