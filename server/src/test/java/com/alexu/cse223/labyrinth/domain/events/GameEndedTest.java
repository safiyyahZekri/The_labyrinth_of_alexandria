package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import org.junit.jupiter.api.Test;

class GameEndedTest {

    @Test
    void storesTurnNumberAndWonStatus() {
        GameEnded event = new GameEnded(12, GameStatus.WON);

        assertEquals(12, event.getTurnNumber());
        assertEquals(GameStatus.WON, event.getStatus());
    }

    @Test
    void storesLostStatus() {
        GameEnded event = new GameEnded(7, GameStatus.LOST);

        assertEquals(GameStatus.LOST, event.getStatus());
    }

    @Test
    void rejectsInProgressBecauseARunningGameHasNotEnded() {
        assertThrows(IllegalArgumentException.class,
                () -> new GameEnded(3, GameStatus.IN_PROGRESS));
    }

    @Test
    void rejectsPausedBecauseAPausedGameHasNotEnded() {
        assertThrows(IllegalArgumentException.class,
                () -> new GameEnded(3, GameStatus.PAUSED));
    }

    @Test
    void rejectsNullStatus() {
        assertThrows(IllegalArgumentException.class,
                () -> new GameEnded(3, null));
    }

    @Test
    void rejectsNegativeTurnNumberThroughTheParentConstructor() {
        assertThrows(IllegalArgumentException.class,
                () -> new GameEnded(-1, GameStatus.WON));
    }
}
