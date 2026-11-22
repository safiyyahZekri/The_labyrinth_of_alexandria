package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class GameEventTest {

    /** GameEvent is abstract, so the test creates a minimal anonymous subclass of it. */
    private GameEvent eventAtTurn(int turnNumber) {
        return new GameEvent(turnNumber) { };
    }

    @Test
    void storesTheTurnNumberItWasCreatedWith() {
        assertEquals(7, eventAtTurn(7).getTurnNumber());
    }

    @Test
    void acceptsTurnNumberZero() {
        assertEquals(0, eventAtTurn(0).getTurnNumber());
    }

    @Test
    void rejectsNegativeTurnNumber() {
        assertThrows(IllegalArgumentException.class, () -> eventAtTurn(-1));
    }
}
