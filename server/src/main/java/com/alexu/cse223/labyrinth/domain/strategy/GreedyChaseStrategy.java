package com.alexu.cse223.labyrinth.domain.strategy;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.Objects;

/**
 * The MEDIUM enemy: it chases the hero when the hero is close, and wanders otherwise.
 *
 * <p>The enemy "senses" the hero only inside a sensing radius {@code r}, measured as
 * Manhattan distance (steps in a straight grid line, walls ignored). Each turn:
 * <ol>
 *   <li>If the hero is unknown ({@code null}) or farther than {@code r}, the enemy does a
 *       random walk (see {@link RandomWalkStrategy}).</li>
 *   <li>Otherwise it looks at its walkable neighbours and picks the one that is
 *       <em>closest to the hero</em>. This is "greedy": it only looks one step ahead, so it
 *       can be fooled by walls, which is what keeps MEDIUM beatable.</li>
 *   <li>If no neighbour is strictly closer than where the enemy stands (it is stuck behind
 *       a wall), it falls back to the random walk so it can wiggle free instead of freezing.</li>
 * </ol>
 *
 * <p>Neighbours that are wells or loopholes are never chosen as a chase step, because the
 * engine refuses to let enemies enter them.
 *
 * <p><b>Determinism.</b> A chase step uses no randomness at all. Ties are broken by the fixed
 * neighbour order UP, DOWN, LEFT, RIGHT. Only the random-walk fallback consumes values from
 * the {@link RandomSource}. The class holds no mutable state, so one instance can be shared.
 */
public class GreedyChaseStrategy implements EnemyMovementStrategy {

    /** Radius used by {@link #GreedyChaseStrategy()}. */
    public static final int DEFAULT_RADIUS = 5;

    private final int radius;
    private final EnemyMovementStrategy fallback;

    /** Creates a strategy with {@link #DEFAULT_RADIUS}. */
    public GreedyChaseStrategy() {
        this(DEFAULT_RADIUS);
    }

    /**
     * Creates a strategy with the given sensing radius.
     *
     * @param radius how far (Manhattan distance) the enemy can sense the hero; 0 means it only
     *               reacts when standing on the hero. Must not be negative
     * @throws IllegalArgumentException if {@code radius} is negative
     */
    public GreedyChaseStrategy(int radius) {
        this(radius, new RandomWalkStrategy());
    }

    /**
     * Package-private so tests can replace the wandering behaviour with a stub and see exactly
     * when the fallback is used.
     */
    GreedyChaseStrategy(int radius, EnemyMovementStrategy fallback) {
        if (radius < 0) {
            throw new IllegalArgumentException("radius must not be negative but was " + radius);
        }
        this.radius = radius;
        this.fallback = Objects.requireNonNull(fallback, "fallback");
    }

    /**
     * The sensing radius of this strategy.
     *
     * @return the radius, 0 or more
     */
    public int getRadius() {
        return radius;
    }

    /**
     * Proposes the enemy's next position: a step toward the hero if the hero is within the
     * sensing radius, otherwise a random-walk step.
     *
     * @param e      the enemy that is about to move; must not be {@code null}
     * @param hero   the hero's position; {@code null} is treated as "hero not sensed"
     * @param maze   the maze the enemy moves in; must not be {@code null}
     * @param random the source of randomness, used only by the random-walk fallback
     * @return a position one step away, or the enemy's own position if it is boxed in
     * @throws NullPointerException if {@code e}, {@code maze} or {@code random} is {@code null}
     */
    @Override
    public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
        Objects.requireNonNull(e, "e");
        Objects.requireNonNull(maze, "maze");
        Objects.requireNonNull(random, "random");

        Position here = e.getPosition();
        if (hero == null || here.manhattanDistance(hero) > radius) {
            return fallback.nextMove(e, hero, maze, random);
        }

        Position best = null;
        int bestDistance = here.manhattanDistance(hero);
        for (Position candidate : maze.neighbours(here)) {
            if (!isEnterableByEnemy(maze, candidate)) {
                continue;
            }
            int distance = candidate.manhattanDistance(hero);
            if (distance < bestDistance) { // strict "<": the first of equally good cells wins
                best = candidate;
                bestDistance = distance;
            }
        }
        return best != null ? best : fallback.nextMove(e, hero, maze, random);
    }

    /** Enemies never step onto wells or loopholes (the engine would reject the move anyway). */
    private static boolean isEnterableByEnemy(Maze maze, Position p) {
        CellType type = maze.cellAt(p).type();
        return type != CellType.WELL && type != CellType.LOOPHOLE;
    }
}