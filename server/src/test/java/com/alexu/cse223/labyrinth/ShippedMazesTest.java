package com.alexu.cse223.labyrinth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.adapter.MazeDirectory;
import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * The maze-design rule (docs/DESIGN.md, decision 9) for every maze we ship: the built-in ones and the
 * files in server/mazes/.
 *
 * <p>The hero cannot walk past an enemy: stepping onto it costs a life. So if a corridor is the
 * only way to the exit and an enemy stands in it, the game cannot be won. The rule is that every
 * cell where an enemy may start (a floor cell outside the spawn safe zone) can be walked around:
 * with that one cell blocked, an exit can still be reached from the entrance. Walls and wells
 * block the hero; a loophole carries the hero to its partner, which enemies cannot follow.
 */
class ShippedMazesTest {

    static Stream<Maze> shippedMazes() {
        List<Maze> mazes = new ArrayList<>();
        HardCodedMazes.availableIds().forEach(id -> mazes.add(HardCodedMazes.load(id)));
        // Tests run from the server folder, the same folder the game server runs from.
        MazeDirectory.sourcesIn(Path.of("mazes")).stream().map(MazeSource::load).forEach(mazes::add);
        return mazes.stream();
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("shippedMazes")
    void everyCellWhereAnEnemyMayStartCanBeWalkedAround(Maze maze) {
        List<Position> blocking = new ArrayList<>();
        for (Position p : enemyStartCells(maze)) {
            if (!exitReachableWithout(maze, p)) {
                blocking.add(p);
            }
        }
        assertTrue(blocking.isEmpty(), maze.getId() + ": an enemy standing on any of " + blocking
                + " would cut the hero off from every exit");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("shippedMazes")
    void hasCellsWhereEnemiesMayStart(Maze maze) {
        assertFalse(enemyStartCells(maze).isEmpty(), maze.getId());
    }

    /** Floor cells outside the spawn safe zone: where GameSessionBuilder may put an enemy. */
    private static List<Position> enemyStartCells(Maze maze) {
        List<Position> cells = new ArrayList<>();
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                Position p = new Position(x, y);
                if (maze.cellAt(p).type() == CellType.FLOOR
                        && p.manhattanDistance(maze.getEntrance()) >= GameSessionBuilder.DEFAULT_SAFE_DISTANCE) {
                    cells.add(p);
                }
            }
        }
        return cells;
    }

    /** Breadth-first search over the hero's moves, with one cell blocked. */
    private static boolean exitReachableWithout(Maze maze, Position blocked) {
        Set<Position> exits = Set.copyOf(maze.getExits());
        Set<Position> seen = new HashSet<>(Set.of(maze.getEntrance()));
        Deque<Position> queue = new ArrayDeque<>(seen);
        while (!queue.isEmpty()) {
            Position p = queue.poll();
            if (exits.contains(p)) {
                return true;
            }
            List<Position> next = new ArrayList<>(maze.neighbours(p));
            if (maze.cellAt(p).type() == CellType.LOOPHOLE) {
                next.add(maze.partnerOf(p));
            }
            for (Position q : next) {
                if (!q.equals(blocked) && maze.cellAt(q).type() != CellType.WELL && seen.add(q)) {
                    queue.add(q);
                }
            }
        }
        return false;
    }
}
