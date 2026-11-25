package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

class HeroMovedTest {

    @Test
    void storesTurnNumberFromAndTo() {
        Position from = new Position(2, 3);
        Position to = new Position(3, 3);

        HeroMoved event = new HeroMoved(4, from, to);

        assertEquals(4, event.getTurnNumber());
        assertEquals(from, event.getFrom());
        assertEquals(to, event.getTo());
    }

    @Test
    void rejectsNullFrom() {
        assertThrows(IllegalArgumentException.class,
                () -> new HeroMoved(1, null, new Position(0, 0)));
    }

    @Test
    void rejectsNullTo() {
        assertThrows(IllegalArgumentException.class,
                () -> new HeroMoved(1, new Position(0, 0), null));
    }

    @Test
    void rejectsNegativeTurnNumberThroughTheParentConstructor() {
        assertThrows(IllegalArgumentException.class,
                () -> new HeroMoved(-1, new Position(0, 0), new Position(1, 0)));
    }
}
