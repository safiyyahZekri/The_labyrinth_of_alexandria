package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.Objects;

/**
 * Event published when the hero picks up a gem.
 *
 * <p>It tells listeners where the gem was (so it can be removed from the board) and how many lives
 * the hero has after picking it up. Because lives are capped by the hero, {@code lives} may be the
 * same as before the gem was collected.
 */
public class GemCollected extends GameEvent {

    private final Position position;
    private final int lives;

    /**
     * Creates the event for one collected gem.
     *
     * <p>Only a living hero can collect a gem, so {@code lives} is at least 1. The upper limit on
     * lives is a rule of the hero and is not checked here.
     *
     * @param turnNumber the turn in which the gem was collected; must not be negative
     * @param position   the cell where the gem was; must not be {@code null}
     * @param lives      the hero's lives after collecting the gem; must be at least {@code 1}
     * @throws IllegalArgumentException if {@code turnNumber} is negative, or {@code lives} is less
     *                                  than {@code 1}
     * @throws NullPointerException     if {@code position} is {@code null}
     */
    public GemCollected(int turnNumber, Position position, int lives) {
        super(turnNumber);
        Objects.requireNonNull(position, "position");
        if (lives < 1) {
            throw new IllegalArgumentException("lives must be at least 1, but was " + lives);
        }
        this.position = position;
        this.lives = lives;
    }

    /**
     * Returns the cell where the collected gem was.
     *
     * @return the gem's position, never {@code null}
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Returns how many lives the hero has after collecting the gem.
     *
     * @return the hero's lives, always {@code >= 1}
     */
    public int getLives() {
        return lives;
    }
}
