package com.alexu.cse223.labyrinth.domain.strategy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Tests for {@link RandomWalkStrategy}.
 */
public class RandomWalkStrategyTest {

    /**
     * Runs the strategy from (3, 1) in the first shipped maze with 200
     * different seeds and checks that every proposed move lands on a
     * walkable tile exactly one step away from the start.
     */
    @Test
    public void nextMoveIsAlwaysWalkableAndAdjacent() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        Position start = new Position(3, 1);
        EnemyMovementStrategy strategy = new RandomWalkStrategy();

        for (int seed = 0; seed < 200; seed++) {
            Position next = strategy.nextMove(new Enemy(start), new Position(1, 1), maze, new SeededRandomSource(seed));

            assertTrue(maze.isWalkable(next), "seed " + seed + " moved into a wall");

            int distance = Math.abs(next.x() - start.x()) + Math.abs(next.y() - start.y());
            assertEquals(1, distance, "seed " + seed + " did not move exactly one tile");
        }
    }

    /**
     * From (2, 2) the neighbours are a well (UP), a loophole (DOWN), the entrance (LEFT) and floor
     * (RIGHT). Only the floor cell is legal, so every seed must pick it instead of proposing a
     * move the engine would reject (which used to freeze the enemy).
     */
    @Test
    public void neverProposesAWellALoopholeOrTheEntrance() {
        Maze maze = HardCodedMazes.fromRows("traps",
                "########",
                "##W....#",
                "#S.....#",
                "##1....#",
                "#......#",
                "#...1..#",
                "#.....E#",
                "########");
        Position start = new Position(2, 2);
        EnemyMovementStrategy strategy = new RandomWalkStrategy();

        for (int seed = 0; seed < 50; seed++) {
            assertEquals(new Position(3, 2), strategy.nextMove(new Enemy(start), new Position(5, 4), maze,
                    new SeededRandomSource(seed)), "seed " + seed);
        }
    }

    /** A hero who teleported stands on a loophole; the enemy may step onto it to catch them. */
    @Test
    public void mayStepOntoTheLoopholeTheHeroStandsOn() {
        Maze maze = HardCodedMazes.fromRows("hero-on-loophole",
                "########",
                "#S######",
                "#.1.####",
                "##.#####",
                "#..1...#",
                "#.....E#",
                "#......#",
                "########");
        // From (2, 3) the only neighbours are the loophole (2, 2) UP and floor (2, 4) DOWN.
        Set<Position> seen = new HashSet<>();
        // One source for many turns, as in a real game. (Fresh java.util.Random objects with
        // neighbouring seeds return almost the same first value, so that would hide variety.)
        SeededRandomSource random = new SeededRandomSource(42);
        for (int turn = 0; turn < 50; turn++) {
            seen.add(new RandomWalkStrategy().nextMove(new Enemy(new Position(2, 3)), new Position(2, 2), maze,
                    random));
        }
        assertTrue(seen.contains(new Position(2, 2)), "never stepped onto the hero's loophole: " + seen);
    }

}
