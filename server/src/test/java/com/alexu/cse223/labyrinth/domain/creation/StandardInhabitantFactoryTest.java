package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Position;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class StandardInhabitantFactoryTest {

    private StandardInhabitantFactory factory;
    private Position testPosition;

    @BeforeEach
    void setUp() {
        // The factory is stateless, so we can just create one instance for all tests
        factory = new StandardInhabitantFactory();
        testPosition = new Position(3, 4);
    }

    @Test
    void createEnemyReturnsAnEnemyAtTheGivenPosition() {
        // 1. Call the method (covers the first line of the class)
        Enemy enemy = factory.createEnemy(testPosition);

        // 2. Verify the contract
        assertNotNull(enemy, "Factory must never return null");
        assertEquals(testPosition, enemy.getPosition(), "Enemy must be created at the exact position requested");
    }

    @Test
    void createGemReturnsAGemAtTheGivenPosition() {
        // 1. Call the method (covers the second line of the class)
        Gem gem = factory.createGem(testPosition);

        // 2. Verify the contract
        assertNotNull(gem, "Factory must never return null");
        assertEquals(testPosition, gem.getPosition(), "Gem must be created at the exact position requested");
    }

    @Test
    void rejectsNullPositions() {
        // The interface contract explicitly says: @throws NullPointerException if p is null
        // Even though this class doesn't write `Objects.requireNonNull(p)`, the Enemy and Gem 
        // constructors do. This test verifies the error propagates correctly.
        
        assertThrows(NullPointerException.class, () -> factory.createEnemy(null), 
                "Creating an enemy with a null position must throw NPE");
                
        assertThrows(NullPointerException.class, () -> factory.createGem(null), 
                "Creating a gem with a null position must throw NPE");
    }
}