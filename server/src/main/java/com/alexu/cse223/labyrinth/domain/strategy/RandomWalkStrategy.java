package com.alexu.cse223.labyrinth.domain.strategy;

import java.util.List;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

public class RandomWalkStrategy implements EnemyMovementStrategy {
    
    @Override 
    public Position nextMove(Enemy e ,Position hero ,Maze maze ,RandomSource rnd){
        
        Position enemyPosition = e.getPosition(); 
        int movement_index = rnd.nextInt() % 4;
        List<Direction> dir = List.of(Direction.UP,Direction.DOWN,Direction.LEFT,Direction.RIGHT);
        Direction move = dir.get(movement_index);

        while ( !maze.cellAt(enemyPosition.move(move)).isWalkable() ) 
        {
            movement_index = rnd.nextInt() %4;
            move = dir.get(movement_index);
        }    

        return enemyPosition.move(move);
    }

}