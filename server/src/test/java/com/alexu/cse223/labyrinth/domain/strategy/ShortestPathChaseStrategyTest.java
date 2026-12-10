package com.alexu.cse223.labyrinth.domain.strategy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * Tests for {@link ShortestPathChaseStrategy}, the "Hard" enemy. The expected answers were worked
 * out by hand and cross-checked with an independent breadth-first search.
 */
class ShortestPathChaseStrategyTest {

    /**
     * Two ways around the walls. From (3, 4) to the hero at (1, 4), the shortest path goes DOWN
     * (4 steps), while going UP, which looks just as close, leads into a dead end.
     */
    private static final Maze TRAP = HardCodedMazes.fromRows("trap",
            "##########",
            "#S.......#",
            "#.######.#",
            "#.#....#.#",
            "#.#.##.#.#",
            "#...#..#.#",
            "#####.##.#",
            "#E.......#",
            "##########");

    /** The well at (2, 3) blocks the short way between (1, 3) and (3, 3). */
    private static final Maze WELL = HardCodedMazes.fromRows("well",
            "##########",
            "#S.......#",
            "#.######.#",
            "#.W......#",
            "#.######.#",
            "#.......E#",
            "##########",
            "##########");

    /** The loophole at (2, 3) (partner (2, 5)) blocks the short way between (1, 3) and (3, 3). */
    private static final Maze LOOPHOLE = HardCodedMazes.fromRows("loophole",
            "##########",
            "#S.......#",
            "#.######.#",
            "#.1......#",
            "#.######.#",
            "#.1.....E#",
            "##########",
            "##########");

    /** The room in rows 3 to 6 has no way out. */
    private static final Maze SEALED = HardCodedMazes.fromRows("sealed",
            "##########",
            "#S......E#",
            "##########",
            "#........#",
            "#........#",
            "#........#",
            "#........#",
            "##########");

    private final ShortestPathChaseStrategy strategy = new ShortestPathChaseStrategy();

    private Position move(Maze maze, Position enemy, Position hero) {
        return strategy.nextMove(new Enemy(enemy), hero, maze, new SeededRandomSource(42));
    }

    // ---- takes the shortest path ---------------------------------------------------------

    @Test
    void firstStepIsOnTheShortestPathEvenWhenAnotherStepLooksCloser() {
        assertEquals(new Position(3, 5), move(TRAP, new Position(3, 4), new Position(1, 4)));
    }

    @Test
    void followingTheStrategyReachesTheHeroInTheShortestNumberOfSteps() {
        Position hero = new Position(1, 4);
        Position enemy = new Position(3, 4);
        int steps = 0;
        while (!enemy.equals(hero) && steps < 20) {
            enemy = move(TRAP, enemy, hero);
            steps++;
        }

        assertEquals(hero, enemy);
        assertEquals(4, steps);
    }

    @Test
    void stepsOntoTheHeroWhenNextToIt() {
        assertEquals(new Position(1, 4), move(TRAP, new Position(1, 5), new Position(1, 4)));
    }

    // ---- respects the cells an enemy may not enter --------------------------------------

    @Test
    void goesAroundAWellInsteadOfThroughIt() {
        assertEquals(new Position(4, 3), move(WELL, new Position(3, 3), new Position(1, 3)));
    }

    @Test
    void goesAroundALoopholeInsteadOfThroughIt() {
        assertEquals(new Position(4, 3), move(LOOPHOLE, new Position(3, 3), new Position(1, 3)));
    }

    @Test
    void wandersWhileTheHeroStandsOnALoophole() {
        // After teleporting, the hero stands on a loophole cell, which enemies may never enter,
        // so the hero is out of reach for that turn and the enemy wanders, as at the entrance.
        Position next = move(LOOPHOLE, new Position(5, 3), new Position(2, 3));
        assertTrue(next.equals(new Position(4, 3)) || next.equals(new Position(6, 3)), "wandered to " + next);
    }

    @Test
    void neverProposesAWallAWellOrALoopholeAndAlwaysMovesAtMostOneStep() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_2);
        Position hero = new Position(1, 1);
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                Position start = new Position(x, y);
                CellType type = maze.cellAt(start).type();
                if (type == CellType.WALL || type == CellType.WELL || type == CellType.LOOPHOLE) {
                    continue;
                }
                Position next = move(maze, start, hero);
                CellType nextType = maze.cellAt(next).type();

                assertTrue(nextType != CellType.WALL && nextType != CellType.WELL
                        && nextType != CellType.LOOPHOLE, "from " + start + " proposed " + next);
                assertTrue(start.manhattanDistance(next) <= 1, "from " + start + " jumped to " + next);
            }
        }
    }

    /** The enemy at (4, 4) is walled in by wells on every side, and the hero is out of reach. */
    private static final Maze BOXED = HardCodedMazes.fromRows("boxed",
            "##########",
            "#S......E#",
            "##########",
            "####W#####",
            "###W.W####",
            "####W#####",
            "##########",
            "##########");

    // ---- wanders when the hero cannot be reached ----------------------------------------

    @Test
    void wandersToARandomNeighbourWhenTheHeroCannotBeReached() {
        Position start = new Position(3, 4);
        Position hero = new Position(2, 1);
        Set<Position> seen = new HashSet<>();
        // One source for many turns, as in a real game. (Fresh java.util.Random objects with
        // neighbouring seeds return almost the same first value, so that would hide variety.)
        SeededRandomSource random = new SeededRandomSource(42);

        for (int turn = 0; turn < 50; turn++) {
            Position next = strategy.nextMove(new Enemy(start), hero, SEALED, random);

            assertEquals(1, start.manhattanDistance(next), "turn " + turn + " did not take one step");
            assertEquals(CellType.FLOOR, SEALED.cellAt(next).type(), "turn " + turn + " left the floor");
            seen.add(next);
        }
        // (3, 4) has four floor neighbours; 50 turns should reach more than one of them.
        assertTrue(seen.size() > 1, "the wandering never varied: " + seen);
    }

    @Test
    void wanderingIsRepeatableForTheSameSeed() {
        Position start = new Position(3, 4);
        Position hero = new Position(2, 1);

        Position first = strategy.nextMove(new Enemy(start), hero, SEALED, new SeededRandomSource(7));
        Position second = strategy.nextMove(new Enemy(start), hero, SEALED, new SeededRandomSource(7));

        assertEquals(first, second);
    }

    @Test
    void neverWandersIntoAWellAndStaysPutWhenBoxedIn() {
        Position start = new Position(4, 4);
        for (int seed = 0; seed < 20; seed++) {
            assertEquals(start, strategy.nextMove(new Enemy(start), new Position(2, 1), BOXED,
                    new SeededRandomSource(seed)));
        }
    }

    // ---- stays put when there is nothing to do ------------------------------------------

    @Test
    void staysPutWhenAlreadyOnTheHero() {
        assertEquals(new Position(2, 5), move(TRAP, new Position(2, 5), new Position(2, 5)));
    }

    // ---- other rules ----------------------------------------------------------------------

    @Test
    void ignoresRandomnessWhileTheHeroIsReachableSoEverySeedGivesTheSameMove() {
        Enemy enemy = new Enemy(new Position(3, 4));
        Position hero = new Position(1, 4);
        Position expected = new Position(3, 5);

        for (int seed = 0; seed < 50; seed++) {
            assertEquals(expected, strategy.nextMove(enemy, hero, TRAP, new SeededRandomSource(seed)));
        }
    }

    @Test
    void doesNotMoveTheEnemyItself() {
        Enemy enemy = new Enemy(new Position(3, 4));

        strategy.nextMove(enemy, new Position(1, 4), TRAP, new SeededRandomSource(42));

        assertEquals(new Position(3, 4), enemy.getPosition());
    }

    @Test
    void rejectsMissingHeroPosition() {
        assertThrows(NullPointerException.class,
                () -> strategy.nextMove(new Enemy(new Position(3, 4)), null, TRAP, new SeededRandomSource(42)));
    }

    @Test
    void rejectsMissingRandomSource() {
        assertThrows(NullPointerException.class,
                () -> strategy.nextMove(new Enemy(new Position(3, 4)), new Position(1, 4), TRAP, null));
    }
}
