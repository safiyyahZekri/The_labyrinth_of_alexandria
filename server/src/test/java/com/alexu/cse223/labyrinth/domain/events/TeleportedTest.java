package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

class TeleportedTest {

    @Test
    void storesTurnNumberFromAndTo() {
        Position loophole = new Position(1, 1);
        Position partner = new Position(7, 5);

        Teleported event = new Teleported(6, loophole, partner);

        assertEquals(6, event.getTurnNumber());
        assertEquals(loophole, event.getFrom());
        assertEquals(partner, event.getTo());
    }

    @Test
    void rejectsNullFrom() {
        assertThrows(IllegalArgumentException.class,
                () -> new Teleported(1, null, new Position(7, 5)));
    }

    @Test
    void rejectsNullTo() {
        assertThrows(IllegalArgumentException.class,
                () -> new Teleported(1, new Position(1, 1), null));
    }

    @Test
    void rejectsNegativeTurnNumberThroughTheParentConstructor() {
        assertThrows(IllegalArgumentException.class,
                () -> new Teleported(-1, new Position(1, 1), new Position(7, 5)));
    }
}
