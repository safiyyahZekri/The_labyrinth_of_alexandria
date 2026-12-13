package com.alexu.cse223.labyrinth.domain.events;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * A listener that records every {@link GameEvent} it receives, in the order
 * received.
 *
 * <p>It never changes the game. It only keeps a history that tests and
 * debugging tools can read afterwards.
 */
public class EventLog implements GameEventListener {

    /**
     * Creates an empty log. Register it with an {@link EventPublisher} to start recording.
     */
    public EventLog() {
        // nothing to set up
    }

    private final List<GameEvent> entries = new ArrayList<>();

    /**
     * Records an event at the end of the log.
     *
     * @param e the event that just happened
     */
    @Override
    public void onEvent(GameEvent e) {
        entries.add(e);
    }

    /**
     * Returns the recorded events, oldest first.
     *
     * @return a read-only view of the log; trying to modify it throws an
     *         {@link UnsupportedOperationException}
     */
    public List<GameEvent> entries() {
        return Collections.unmodifiableList(entries);
    }
}