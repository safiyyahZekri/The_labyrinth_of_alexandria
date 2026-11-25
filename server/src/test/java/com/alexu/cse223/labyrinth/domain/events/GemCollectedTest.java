package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

class GemCollectedTest {

    @Test
    void storesTurnNumberPositionAndLives() {
        Position gemCell = new Position(4, 2);

        GemCollected event = new GemCollected(8, gemCell, 4);

        assertEquals(8, event.getTurnNumber());
        assertEquals(gemCell, event.getPosition());
        assertEquals(4, event.getLives());
    }

    @Test
    void allowsOneLifeAsTheLowestValue() {
        GemCollected event = new GemCollected(1, new Position(0, 0), 1);

        assertEquals(1, event.getLives());
    }

    @Test
    void rejectsZeroLivesBecauseOnlyALivingHeroCanCollectAGem() {
        assertThrows(IllegalArgumentException.class,
                () -> new GemCollected(1, new Position(0, 0), 0));
    }

    @Test
    void rejectsNullPosition() {
        assertThrows(IllegalArgumentException.class,
                () -> new GemCollected(1, null, 3));
    }

    @Test
    void rejectsNegativeTurnNumberThroughTheParentConstructor() {
        assertThrows(IllegalArgumentException.class,
                () -> new GemCollected(-1, new Position(0, 0), 3));
    }
}
