package com.alexu.cse223.labyrinth.domain.events;

/**
 * Event published when the hero loses a life, either by stepping into a well or by touching an
 * enemy.
 *
 * <p>It tells listeners why the life was lost and how many lives remain after the loss. When
 * {@code livesLeft} is {@code 0} the game is lost, and a {@code GameEnded} event follows.
 */
public class LifeLost extends GameEvent {

    private final LifeLossCause cause;
    private final int livesLeft;

    /**
     * Creates the event for one lost life.
     *
     * <p>The maximum number of lives is a rule of the hero, not of this event, so only the lower
     * bound is checked here.
     *
     * @param turnNumber the turn in which the life was lost; must not be negative
     * @param cause      why the life was lost; must not be {@code null}
     * @param livesLeft  the hero's lives after the loss; {@code 0} means no lives remain; must not
     *                   be negative
     * @throws IllegalArgumentException if {@code turnNumber} or {@code livesLeft} is negative, or
     *                                  {@code cause} is {@code null}
     */
    public LifeLost(int turnNumber, LifeLossCause cause, int livesLeft) {
        super(turnNumber);
        if (cause == null) {
            throw new IllegalArgumentException("cause must not be null");
        }
        if (livesLeft < 0) {
            throw new IllegalArgumentException(
                    "livesLeft must not be negative, but was " + livesLeft);
        }
        this.cause = cause;
        this.livesLeft = livesLeft;
    }

    /**
     * Returns why the life was lost.
     *
     * @return the cause, never {@code null}
     */
    public LifeLossCause getCause() {
        return cause;
    }

    /**
     * Returns how many lives the hero has after this loss.
     *
     * @return the remaining lives, always {@code >= 0}; {@code 0} means the game is lost
     */
    public int getLivesLeft() {
        return livesLeft;
    }
}
