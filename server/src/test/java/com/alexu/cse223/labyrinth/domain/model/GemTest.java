package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class GemTest {
    
    /**
     * Verifies that the constructor stores the position and that
     * {@link Gem#getPosition()} returns it.
     */
    @Test 
    public void verifyConstructorAndGetter(){
        
        Gem gem = new Gem(new Position(1,1));

        assertEquals(new Position(1, 1), gem.getPosition());
    }

}