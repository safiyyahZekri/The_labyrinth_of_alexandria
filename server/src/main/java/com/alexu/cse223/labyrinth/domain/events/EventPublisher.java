package com.alexu.cse223.labyrinth.domain.events;

import java.util.ArrayList;
import java.util.List;

/**
 * Delivers game events to every subscribed {@link GameEventListener}.
 *
 * <p>This is the "subject" side of the Observer pattern. The game engine gives each event to
 * {@link #publish(GameEvent)} and never needs to know who is listening; listeners are added from
 * outside with {@link #subscribe(GameEventListener)}. The publisher holds the listeners but does
 * not create or own them (aggregation).
 *
 * <p>Delivery is immediate and in order: each event reaches every listener, in the order the
 * listeners subscribed, before {@code publish} returns.
 */
public class EventPublisher {

    private final List<GameEventListener> listeners = new ArrayList<>();

    /**
     * Creates a publisher that has no listeners yet.
     */
    public EventPublisher() {
        // nothing to do: the listener list starts empty
    }

    /**
     * Adds a listener that will receive every event published from now on.
     *
     * <p>Events published before the call are not replayed. Subscribing a listener that is
     * already subscribed has no effect, so it is never notified twice for one event.
     *
     * @param l the listener to add; must not be {@code null}
     * @throws IllegalArgumentException if {@code l} is {@code null}
     */
    public void subscribe(GameEventListener l) {
        if (l == null) {
            throw new IllegalArgumentException("listener must not be null");
        }
        if (!listeners.contains(l)) {
            listeners.add(l);
        }
    }

    /**
     * Delivers an event to every subscribed listener, in the order they subscribed.
     *
     * <p>Each listener's {@link GameEventListener#onEvent(GameEvent)} is called exactly once
     * before this method returns. With no listeners, nothing happens. If a listener throws an
     * exception, it propagates to the caller and the remaining listeners are not notified of
     * this event.
     *
     * @param e the event to deliver; must not be {@code null}
     * @throws IllegalArgumentException if {@code e} is {@code null}; no listener is notified
     */
    public void publish(GameEvent e) {
        if (e == null) {
            throw new IllegalArgumentException("event must not be null");
        }
        for (GameEventListener listener : listeners) {
            listener.onEvent(e);
        }
    }
}
