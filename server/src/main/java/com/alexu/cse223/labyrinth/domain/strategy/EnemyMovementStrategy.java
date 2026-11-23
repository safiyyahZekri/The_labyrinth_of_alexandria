package com.alexu.cse223.labyrinth.domain.strategy;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

public interface EnemyMovementStrategy {

    public Position nextMove(Enemy e ,Position hero ,Maze maze ,RandomSource rnd);
    
} 
