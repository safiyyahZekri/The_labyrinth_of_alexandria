package com.alexu.cse223.labyrinth.domain.strategy;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayDeque;
import java.util.HashMap;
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
 */
public class ShortestPathChaseStrategy implements EnemyMovementStrategy {

    /**
     * Proposes the first step of a shortest path from the enemy to the hero.
     *
     * <p>This strategy is fully deterministic: it never uses {@code random}.
     *
     * @param e      the enemy that is about to move; must not be {@code null}. It is not moved
     * @param hero   the hero's position; must not be {@code null}
     * @param maze   the maze the enemy moves in; must not be {@code null}
     * @param random not used; may be {@code null}
     * @return the next cell on a shortest path to the hero (the hero's own position when the
     *         enemy is next to it), or the enemy's current position if it already stands on the
     *         hero or cannot reach the hero at all
     * @throws NullPointerException if {@code e}, {@code hero} or {@code maze} is {@code null}
     */
    @Override
    public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
        Objects.requireNonNull(e, "e");
        Objects.requireNonNull(hero, "hero");
        Objects.requireNonNull(maze, "maze");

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
        return start;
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
