package com.alexu.cse223.labyrinth.domain.events;

/**
 * Something that happened during a turn of a game, such as the hero moving or losing a life.
 *
 * <p>This is the common parent of all concrete events ({@code HeroMoved}, {@code LifeLost},
 * {@code GemCollected}, {@code Teleported}, {@code GameEnded}). The {@code GameEngine} creates
 * events, and the {@code EventPublisher} delivers them to every {@code GameEventListener}; both
 * work only with this base type, so they never depend on a concrete kind of event.
 *
 * <p>Events are immutable: one event object is delivered to several listeners, and none of
 * them may change what the others see.
 */
public abstract class GameEvent {

    private final int turnNumber;

    /**
     * Creates an event that happened in the given turn.
     *
     * @param turnNumber the number of the turn in which the event happened, as counted by the
     *                   game session; must not be negative
     * @throws IllegalArgumentException if {@code turnNumber} is negative
     */
    protected GameEvent(int turnNumber) {
        if (turnNumber < 0) {
            throw new IllegalArgumentException(
                    "turnNumber must not be negative, but was " + turnNumber);
        }
        this.turnNumber = turnNumber;
    }

    /**
     * Returns the turn in which this event happened.
     *
     * @return the turn number given at creation, always {@code >= 0}
     */
    public int getTurnNumber() {
        return turnNumber;
    }

    /**
     * Returns the name that identifies what kind of event this is, such as {@code "HeroMoved"} or
     * {@code "LifeLost"}.
     *
     * <p>The API sends events to the client as JSON, and this name becomes the {@code type}
     * property, so the client can tell the kinds apart and read the right fields of each. The
     * name is the simple class name. Because it is taken from the class, a new kind of event
     * needs no change here, but renaming an event class changes what the client receives, so
     * {@code GameEventTypeTest} pins the names.
     *
     * @return the simple name of this event's class, never {@code null}
     */
    public String getType() {
        return getClass().getSimpleName();
    }
}
