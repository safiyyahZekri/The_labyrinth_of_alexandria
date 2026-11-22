package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class LifeLostTest {

    @Test
    void storesTurnNumberCauseAndLivesLeft() {
        LifeLost event = new LifeLost(5, LifeLossCause.WELL, 2);

        assertEquals(5, event.getTurnNumber());
        assertEquals(LifeLossCause.WELL, event.getCause());
        assertEquals(2, event.getLivesLeft());
    }

    @Test
    void storesEnemyAsCause() {
        LifeLost event = new LifeLost(3, LifeLossCause.ENEMY, 1);

        assertEquals(LifeLossCause.ENEMY, event.getCause());
    }

    @Test
    void allowsZeroLivesLeftWhenTheLastLifeIsLost() {
        LifeLost event = new LifeLost(9, LifeLossCause.ENEMY, 0);

        assertEquals(0, event.getLivesLeft());
    }

    @Test
    void rejectsNegativeLivesLeft() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(1, LifeLossCause.WELL, -1));
    }

    @Test
    void rejectsNullCause() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(1, null, 2));
    }

    @Test
    void rejectsNegativeTurnNumberThroughTheParentConstructor() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(-1, LifeLossCause.WELL, 2));
    }
}
