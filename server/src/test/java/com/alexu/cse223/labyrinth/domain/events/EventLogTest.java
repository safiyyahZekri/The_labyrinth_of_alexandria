package com.alexu.cse223.labyrinth.domain.events;
import com.alexu.cse223.labyrinth.domain.model.Position;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.Test;

class EventLogTest {
    
    @Test 
    void recordsEventsInOrder(){
        EventLog eventLog = new EventLog();
        GameEvent gameEventOne = new HeroMoved(5, new Position(1,1), new Position(1,2));
        GameEvent gameEventTwo = new HeroMoved(6, new Position(1,2), new Position(1,3));
        GameEvent gameEventThree = new HeroMoved(7, new Position(1,3), new Position(1,4));

        eventLog.onEvent(gameEventOne);
        eventLog.onEvent(gameEventTwo);
        eventLog.onEvent(gameEventThree);

        List<GameEvent> expected = List.of(gameEventOne,gameEventTwo,gameEventThree);

        assertEquals(expected, eventLog.entries());

    }

    @Test 
    void newLogIsEmpty(){
        EventLog eventLog = new EventLog();
        assertTrue(eventLog.entries().isEmpty());
    }

    @Test 
    void entriesCannotBeModified(){
        EventLog eventLog = new EventLog();
        GameEvent gameEvent = new HeroMoved(5, new Position(1,1), new Position(1,2));

        assertThrows(UnsupportedOperationException.class,() -> eventLog.entries().add(gameEvent));

    }

}
