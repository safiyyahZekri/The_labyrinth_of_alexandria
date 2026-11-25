package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Event published when the hero enters a loophole and is carried to its paired loophole.
 *
 * <p>Which loophole is paired with which is decided by the maze, not by this event; the event only
 * reports the jump so listeners can show it (for example with a teleport effect instead of a
 * normal step).
 */
public class Teleported extends GameEvent {

    private final Position from;
    private final Position to;

    /**
     * Creates the event for one teleport.
     *
     * <p>{@link Position} is immutable, so the given positions are stored as they are.
     *
     * @param turnNumber the turn in which the teleport happened; must not be negative
     * @param from       the loophole the hero entered; must not be {@code null}
     * @param to         the paired loophole where the hero arrives; must not be {@code null}
     * @throws IllegalArgumentException if {@code turnNumber} is negative, or {@code from} or
     *                                  {@code to} is {@code null}
     */
    public Teleported(int turnNumber, Position from, Position to) {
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
     * Returns the loophole the hero entered.
     *
     * @return the starting loophole's position, never {@code null}
     */
    public Position getFrom() {
        return from;
    }

    /**
     * Returns the loophole where the hero arrived.
     *
     * @return the paired loophole's position, never {@code null}
     */
    public Position getTo() {
        return to;
    }
}
