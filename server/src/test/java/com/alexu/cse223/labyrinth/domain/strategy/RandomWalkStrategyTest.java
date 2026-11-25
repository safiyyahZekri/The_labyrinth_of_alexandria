package com.alexu.cse223.labyrinth.domain.strategy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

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

}
