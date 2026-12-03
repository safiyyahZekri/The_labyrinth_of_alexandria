package com.alexu.cse223.labyrinth.domain.strategy;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Queue;

/**
 * Enemy strategy for the hardest level: the enemy always takes a step along a shortest path to
 * the hero.
 *
 * <p>The path is found with breadth-first search (BFS) from the enemy. BFS visits cells in order
 * of distance, so the first time it reaches the hero it has found a shortest path; following the
 * recorded steps backwards gives the first step of that path.
 *
 * <p>The enemy only walks through cells it is allowed to enter: never walls, wells or loopholes,
 * because the game engine rejects those moves for enemies. The only exception is the hero's own
 * cell, which is always a valid target (a hero who teleported stands on a loophole). Neighbours
 * are tried in the fixed order of {@link Maze#neighbours(Position)}, so when several shortest
 * paths exist, the same one is chosen every time.
 *
 * <p>If no such path exists (for example the hero teleported into a part of the maze that only
 * a loophole leads to), the enemy cannot hunt, so it wanders instead: it steps to a uniformly
 * chosen neighbour it may enter, like the random walk of the easier levels. The specification
 * leaves this case open; this is the team's decision and is stated in the README.
 */
public class ShortestPathChaseStrategy implements EnemyMovementStrategy {

    /**
     * Proposes the first step of a shortest path from the enemy to the hero.
     *
     * <p>While the hero is reachable, the move is fully deterministic and {@code random} is not
     * used. Only when the hero cannot be reached does the enemy wander: it then consumes exactly
     * one value from {@code random} ({@code nextInt(k)}, where {@code k} is the number of
     * neighbours it may enter), or none if it is boxed in. With a seeded {@code random} the game
     * therefore still replays identically.
     *
     * @param e      the enemy that is about to move; must not be {@code null}. It is not moved
     * @param hero   the hero's position; must not be {@code null}
     * @param maze   the maze the enemy moves in; must not be {@code null}
     * @param random the source of randomness for wandering; must not be {@code null}
     * @return the next cell on a shortest path to the hero (the hero's own position when the
     *         enemy is next to it); the enemy's current position if it already stands on the
     *         hero; or, if the hero cannot be reached, a random neighbour the enemy may enter
     *         (its current position if there is none)
     * @throws NullPointerException if {@code e}, {@code hero}, {@code maze} or {@code random}
     *                              is {@code null}
     */
    @Override
    public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
        Objects.requireNonNull(e, "e");
        Objects.requireNonNull(hero, "hero");
        Objects.requireNonNull(maze, "maze");
        Objects.requireNonNull(random, "random");

        Position start = e.getPosition();
        if (start.equals(hero)) {
            return start;
        }

        // cameFrom.get(p) is the cell BFS came from when it first reached p.
        Map<Position, Position> cameFrom = new HashMap<>();
        Queue<Position> queue = new ArrayDeque<>();
        cameFrom.put(start, start);
        queue.add(start);

        while (!queue.isEmpty()) {
            Position current = queue.remove();
            for (Position next : maze.neighbours(current)) {
                if (cameFrom.containsKey(next) || !canEnter(next, hero, maze)) {
                    continue;
                }
                cameFrom.put(next, current);
                if (next.equals(hero)) {
                    return firstStep(start, hero, cameFrom);
                }
                queue.add(next);
            }
        }
        return wander(start, hero, maze, random);
    }

    /** A uniformly chosen neighbour the enemy may enter, or {@code start} if it is boxed in. */
    private static Position wander(Position start, Position hero, Maze maze, RandomSource random) {
        List<Position> options = new ArrayList<>();
        for (Position next : maze.neighbours(start)) {
            if (canEnter(next, hero, maze)) {
                options.add(next);
            }
        }
        if (options.isEmpty()) {
            return start;
        }
        return options.get(random.nextInt(options.size()));
    }

    /** Whether the enemy may step onto {@code p}; the hero's cell is always allowed. */
    private static boolean canEnter(Position p, Position hero, Maze maze) {
        if (p.equals(hero)) {
            return true;
        }
        CellType type = maze.cellAt(p).type();
        return type != CellType.WELL && type != CellType.LOOPHOLE;
    }

    /** Walks back from the hero along {@code cameFrom} to the cell right after {@code start}. */
    private static Position firstStep(Position start, Position hero, Map<Position, Position> cameFrom) {
        Position step = hero;
        while (!cameFrom.get(step).equals(start)) {
            step = cameFrom.get(step);
        }
        return step;
    }
}
