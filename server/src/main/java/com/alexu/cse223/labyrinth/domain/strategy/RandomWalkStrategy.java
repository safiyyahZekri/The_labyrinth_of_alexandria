package com.alexu.cse223.labyrinth.domain.strategy;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;
import java.util.Objects;

/**
 * Enemy strategy that wanders at random: each turn it moves to a uniformly chosen neighbour it
 * is allowed to enter. The hero's position does not influence the choice.
 */
public class RandomWalkStrategy implements EnemyMovementStrategy {

    /**
     * Picks a uniformly random neighbour the enemy may enter, as defined by
     * {@link Maze#isEnterableByEnemy(Position, Position)}: never a wall, well or the entrance,
     * and a loophole only if the hero stands on it. If there is no such neighbour, the enemy's
     * current position is returned (it stays put).
     *
     * <p>Consumes exactly one value from {@code random} ({@code nextInt(k)} where {@code k} is
     * the number of neighbours it may enter), or none if the enemy is boxed in. Neighbours are
     * ordered UP, DOWN, LEFT, RIGHT, so a seeded game replays identically.
     *
     * @param e      the enemy that is about to move; must not be {@code null}
     * @param hero   the hero's position; only used to allow the hero's own loophole cell, may be
     *               {@code null}
     * @param maze   the maze the enemy moves in; must not be {@code null}
     * @param random the source of randomness; must not be {@code null}
     * @return a position exactly one step away that the enemy may enter, or the enemy's current
     *         position if it is boxed in
     * @throws NullPointerException if {@code e}, {@code maze} or {@code random} is {@code null}
     */
    @Override
    public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
        Objects.requireNonNull(e, "e");
        Objects.requireNonNull(maze, "maze");
        Objects.requireNonNull(random, "random");

        Position enemyPosition = e.getPosition();
        List<Position> options = maze.enemyNeighbours(enemyPosition, hero);
        if (options.isEmpty()) {
            return enemyPosition;
        }
        return options.get(random.nextInt(options.size()));
    }
}
