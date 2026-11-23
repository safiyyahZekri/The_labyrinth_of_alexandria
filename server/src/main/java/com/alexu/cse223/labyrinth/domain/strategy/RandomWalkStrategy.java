package com.alexu.cse223.labyrinth.domain.strategy;

import java.util.List;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Enemy strategy that wanders at random: each turn it moves to a uniformly
 * chosen walkable orthogonal neighbour. The hero's position is ignored.
 */
public class RandomWalkStrategy implements EnemyMovementStrategy {

    /**
     * Picks a random walkable orthogonal neighbour of the enemy. Wells and
     * loopholes count as walkable here; the game engine rejects those moves
     * for enemies. If there is no walkable neighbour, the enemy's current
     * position is returned (it stays put).
     *
     * <p>Consumes exactly one value from {@code random} ({@code nextInt(k)}
     * where {@code k} is the number of walkable neighbours), or none if the
     * enemy is boxed in. Neighbours are ordered UP, DOWN, LEFT, RIGHT.
     *
     * @param e      the enemy that is about to move; must not be {@code null}
     * @param hero   the hero's position; not used by this strategy, may be {@code null}
     * @param maze   the maze the enemy moves in
     * @param random the source of randomness
     * @return a walkable position exactly one step away, or the enemy's current
     *         position if it is boxed in
     * @throws NullPointerException if {@code e}, {@code maze} or {@code random} is {@code null}
     */
    @Override 
    public Position nextMove(Enemy e ,Position hero ,Maze maze ,RandomSource random){
        
        Position enemyPosition = e.getPosition(); 
        List<Position> validPositions = maze.neighbours(enemyPosition);
        
        if (validPositions.isEmpty()){
            return enemyPosition;
        }
        

        return validPositions.get(random.nextInt(validPositions.size()));
    }

}