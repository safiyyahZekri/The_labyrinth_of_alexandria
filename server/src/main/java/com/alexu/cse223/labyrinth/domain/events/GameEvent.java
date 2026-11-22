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
}
