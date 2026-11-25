package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Event published when the hero's position changes.
 *
 * <p>Listeners use it to show where the hero is now. Whether the step was legal (one cell, not
 * into a wall) is decided by the engine before this event is created; the event only reports the
 * result. A move rejected by the engine produces no event.
 */
public class HeroMoved extends GameEvent {

    private final Position from;
    private final Position to;

    /**
     * Creates the event for one change of the hero's position.
     *
     * <p>{@link Position} is immutable, so the given positions are stored as they are.
     *
     * @param turnNumber the turn in which the hero moved; must not be negative
     * @param from       the cell the hero was on before; must not be {@code null}
     * @param to         the cell the hero is on now; must not be {@code null}
     * @throws IllegalArgumentException if {@code turnNumber} is negative, or {@code from} or
     *                                  {@code to} is {@code null}
     */
    public HeroMoved(int turnNumber, Position from, Position to) {
        super(turnNumber);
        if (from == null) {
            throw new IllegalArgumentException("from must not be null");
        }
        if (to == null) {
            throw new IllegalArgumentException("to must not be null");
        }
        this.from = from;
        this.to = to;
    }

    /**
     * Returns where the hero was before this move.
     *
     * @return the previous position, never {@code null}
     */
    public Position getFrom() {
        return from;
    }

    /**
     * Returns where the hero is after this move.
     *
     * @return the new position, never {@code null}
     */
    public Position getTo() {
        return to;
    }
}
