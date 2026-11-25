package com.alexu.cse223.labyrinth.domain.strategy;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Strategy that decides where an enemy wants to move on its next turn.
 */
public interface EnemyMovementStrategy {

    /**
     * Proposes the next position for an enemy. This method does not move the
     * enemy itself; it only returns the destination it would like to reach.
     * The caller (the game engine) makes the final decision and may reject the
     * proposal, for example if another enemy already stands there.
     *
     * @param e    the enemy that is about to move
     * @param hero the current position of the hero; strategies that ignore the
     *             hero, such as a random walk, may accept {@code null}
     * @param maze the maze the enemy moves in
     * @param random  the source of randomness, injectable so tests can be deterministic
     * @return the proposed position; the enemy's current position means "stay"
     */
    Position nextMove(Enemy e ,Position hero ,Maze maze ,RandomSource random);
    
}