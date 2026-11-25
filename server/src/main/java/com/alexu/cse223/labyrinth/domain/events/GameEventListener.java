package com.alexu.cse223.labyrinth.domain.events;

/**
 * An observer that wants to be told about every {@link GameEvent} of a game.
 *
 * <p>This is the "observer" role of the Observer pattern. Listeners subscribe to an
 * {@code EventPublisher}, which calls {@link #onEvent(GameEvent)} once for each published
 * event. The game engine never knows which concrete listeners exist (for example a HUD
 * projector or an event log), so a new listener can be added without changing the engine.
 *
 * <p>Listeners only react to what happened; they must not change the state of the game.
 */
public interface GameEventListener {

    /**
     * Called by the publisher once for each event, in the order the events were published.
     *
     * <p>The event is shared with the other listeners and is immutable. An implementation that
     * cares only about some kinds of event can check the concrete type and ignore the rest.
     *
     * @param e the event that just happened; never {@code null}
     */
    void onEvent(GameEvent e);
}
