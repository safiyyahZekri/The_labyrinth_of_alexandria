package com.alexu.cse223.labyrinth.domain.strategy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Tests for {@link GreedyChaseStrategy}. */
class GreedyChaseStrategyTest {

    /** Open 6x6 room (inside the border wall), so nothing blocks a straight chase. */
    private static Maze openMaze() {
        return HardCodedMazes.fromRows("open",
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
    }

    /** Same room, but a well at (4,3) sits between an enemy at (5,3) and a hero at (1,3). */
    private static Maze mazeWithWell() {
        return HardCodedMazes.fromRows("well",
                "########",
                "#S.....#",
                "#......#",
                "#...W..#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
    }

    /** A fallback that always answers (0,0) and counts calls, so tests can see when it is used. */
    private static final class CountingFallback implements EnemyMovementStrategy {
        int calls;

        @Override
        public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
            calls++;
            return new Position(0, 0);
        }
    }

    /** Walks an enemy for {@code steps} turns and records every position it proposes. */
    private static List<Position> walk(Position start, Position hero, Maze maze, long seed, int steps) {
        GreedyChaseStrategy strategy = new GreedyChaseStrategy();
        RandomSource random = new SeededRandomSource(seed);
        Enemy enemy = new Enemy(start);
        List<Position> moves = new ArrayList<>();
        for (int i = 0; i < steps; i++) {
            Position next = strategy.nextMove(enemy, hero, maze, random);
            moves.add(next);
            enemy.moveTo(next);
        }
        return moves;
    }

    @Test
    void sameSeedGivesTheSameMovesWhileWandering() {
        Maze maze = openMaze();
        Position start = new Position(6, 5);
        Position farHero = new Position(1, 1); // distance 9 > radius 5, so the enemy wanders

        List<Position> first = walk(start, farHero, maze, 42L, 40);
        List<Position> second = walk(start, farHero, maze, 42L, 40);

        assertEquals(first, second);
    }

    @Test
    void differentSeedsCanGiveDifferentWanderingMoves() {
        Maze maze = openMaze();
        Position start = new Position(6, 5);
        Position farHero = new Position(1, 1);

        assertNotEquals(walk(start, farHero, maze, 1L, 40), walk(start, farHero, maze, 2L, 40));
    }

    @Test
    void sameSeedGivesTheSameMovesWhileChasing() {
        Maze maze = openMaze();
        Position start = new Position(5, 3);
        Position hero = new Position(1, 3);

        assertEquals(walk(start, hero, maze, 7L, 3), walk(start, hero, maze, 7L, 3));
    }

    @Test
    void chasingEnemyMovesTowardTheHeroEveryStepAndReachesIt() {
        Maze maze = openMaze();
        Position hero = new Position(1, 3);
        Enemy enemy = new Enemy(new Position(5, 3)); // distance 4, inside radius 5
        GreedyChaseStrategy strategy = new GreedyChaseStrategy();
        RandomSource random = new SeededRandomSource(1L);

        int distance = enemy.getPosition().manhattanDistance(hero);
        while (distance > 0) {
            Position next = strategy.nextMove(enemy, hero, maze, random);
            int newDistance = next.manhattanDistance(hero);
            assertEquals(distance - 1, newDistance, "each chase step must get exactly one closer");
            enemy.moveTo(next);
            distance = newDistance;
        }
        assertEquals(hero, enemy.getPosition());
    }

    @Test
    void chaseStepDoesNotUseTheRandomSource() {
        RandomSource exploding = new RandomSource() {
            @Override public int nextInt(int bound) { throw new AssertionError("random used"); }
            @Override public double nextDouble() { throw new AssertionError("random used"); }
        };

        Position next = new GreedyChaseStrategy().nextMove(
                new Enemy(new Position(5, 3)), new Position(1, 3), openMaze(), exploding);

        assertEquals(new Position(4, 3), next);
    }

    @Test
    void tiesArePickedInUpDownLeftRightOrder() {
        // Hero is diagonal: equally good neighbours are resolved by the fixed order.
        Position next = new GreedyChaseStrategy().nextMove(
                new Enemy(new Position(3, 3)), new Position(1, 1), openMaze(), new SeededRandomSource(1L));

        assertEquals(new Position(3, 2), next); // UP comes before LEFT
    }

    @Test
    void heroOutsideTheRadiusUsesTheFallback() {
        CountingFallback fallback = new CountingFallback();
        GreedyChaseStrategy strategy = new GreedyChaseStrategy(2, fallback);

        Position next = strategy.nextMove(
                new Enemy(new Position(6, 6)), new Position(1, 1), openMaze(), new SeededRandomSource(1L));

        assertEquals(1, fallback.calls);
        assertEquals(new Position(0, 0), next);
    }

    @Test
    void unknownHeroUsesTheFallback() {
        CountingFallback fallback = new CountingFallback();

        new GreedyChaseStrategy(5, fallback).nextMove(
                new Enemy(new Position(3, 3)), null, openMaze(), new SeededRandomSource(1L));

        assertEquals(1, fallback.calls);
    }

    @Test
    void heroInsideTheRadiusDoesNotUseTheFallback() {
        CountingFallback fallback = new CountingFallback();

        new GreedyChaseStrategy(5, fallback).nextMove(
                new Enemy(new Position(5, 3)), new Position(1, 3), openMaze(), new SeededRandomSource(1L));

        assertEquals(0, fallback.calls);
    }

    @Test
    void enemyBlockedByAWellFallsBackInsteadOfFreezing() {
        CountingFallback fallback = new CountingFallback();
        // The only closer cell, (4,3), is a well, and every other neighbour is farther away.
        Position next = new GreedyChaseStrategy(5, fallback).nextMove(
                new Enemy(new Position(5, 3)), new Position(1, 3), mazeWithWell(), new SeededRandomSource(1L));

        assertEquals(1, fallback.calls);
        assertEquals(new Position(0, 0), next);
    }

    @Test
    void chaseStepNeverPicksAWell() {
        // The fallback stays put, so any proposal other than "stay" comes from the chase step.
        EnemyMovementStrategy stayPut = (e, hero, maze, random) -> e.getPosition();
        GreedyChaseStrategy strategy = new GreedyChaseStrategy(5, stayPut);
        Maze maze = mazeWithWell();
        Position hero = new Position(1, 3);

        // From (5,3) the well (4,3) is the only closer cell: the chase must refuse it and use
        // the fallback instead.
        Position next = strategy.nextMove(new Enemy(new Position(5, 3)), hero, maze, new SeededRandomSource(3L));

        assertEquals(new Position(5, 3), next);
        assertNotEquals(new Position(4, 3), next);
    }

    @Test
    void radiusZeroOnlyReactsOnTheHerosOwnCell() {
        CountingFallback fallback = new CountingFallback();
        GreedyChaseStrategy strategy = new GreedyChaseStrategy(0, fallback);

        strategy.nextMove(new Enemy(new Position(3, 3)), new Position(3, 4), openMaze(), new SeededRandomSource(1L));

        assertEquals(1, fallback.calls);
    }

    @Test
    void radiusIsReported() {
        assertEquals(GreedyChaseStrategy.DEFAULT_RADIUS, new GreedyChaseStrategy().getRadius());
        assertEquals(3, new GreedyChaseStrategy(3).getRadius());
    }

    @Test
    void constructorsRejectBadArguments() {
        assertThrows(IllegalArgumentException.class, () -> new GreedyChaseStrategy(-1));
        assertThrows(NullPointerException.class, () -> new GreedyChaseStrategy(1, null));
    }

    @Test
    void nextMoveRejectsNullArguments() {
        GreedyChaseStrategy strategy = new GreedyChaseStrategy();
        Maze maze = openMaze();
        Enemy enemy = new Enemy(new Position(3, 3));
        RandomSource random = new SeededRandomSource(1L);
        Position hero = new Position(1, 1);

        assertThrows(NullPointerException.class, () -> strategy.nextMove(null, hero, maze, random));
        assertThrows(NullPointerException.class, () -> strategy.nextMove(enemy, hero, null, random));
        assertThrows(NullPointerException.class, () -> strategy.nextMove(enemy, hero, maze, null));
    }

    @Test
    void everyProposedMoveIsOneWalkableStepAway() {
        Maze maze = openMaze();
        for (long seed = 0; seed < 50; seed++) {
            for (Position p : walk(new Position(4, 4), new Position(2, 2), maze, seed, 20)) {
                assertTrue(maze.isWalkable(p));
            }
        }
    }
}
