package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class EnemyTest {
    
    /**
     * Verifies that {@link Enemy#moveTo(Position)} updates the position
     * returned by {@link Enemy#getPosition()}.
     */
    @Test 
    public void moveToZeroZero(){
        
        Enemy enemy = new Enemy(new Position(1,1));

        Position newEnemyPosition = new Position(0,0);

        enemy.moveTo(newEnemyPosition);

        assertEquals(newEnemyPosition, enemy.getPosition());
    }

    @Test
    public void remembersItsStartAndCanGoBackThere(){
        Enemy enemy = new Enemy(new Position(4, 2));

        enemy.moveTo(new Position(5, 2));
        enemy.moveTo(new Position(5, 3));

        assertEquals(new Position(4, 2), enemy.getStartPosition());
        enemy.returnToStart();
        assertEquals(new Position(4, 2), enemy.getPosition());
    }

}