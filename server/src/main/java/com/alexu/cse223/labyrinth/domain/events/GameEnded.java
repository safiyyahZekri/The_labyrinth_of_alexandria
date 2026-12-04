package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import java.util.Objects;

/**
 * Event published when a game finishes, either because the hero reached an exit or because the
 * hero has no lives left.
 *
 * <p>It is always the last event of the turn in which the game ended; after it the game accepts no
 * more moves.
 */
public class GameEnded extends GameEvent {

    private final GameStatus status;

    /**
     * Creates the event for the end of a game.
     *
     * <p>Only final statuses are accepted: a game that is still running or paused has not ended.
     * If a new final status is ever added to {@link GameStatus}, this check must accept it too.
     *
     * @param turnNumber the turn in which the game ended; must not be negative
     * @param status     how the game ended; must be {@link GameStatus#WON} or
     *                   {@link GameStatus#LOST}
     * @throws IllegalArgumentException if {@code turnNumber} is negative, or {@code status} is not
     *                                  a final status
     * @throws NullPointerException     if {@code status} is {@code null}
     */
    public GameEnded(int turnNumber, GameStatus status) {
        super(turnNumber);
        Objects.requireNonNull(status, "status");
        if (status != GameStatus.WON && status != GameStatus.LOST) {
            throw new IllegalArgumentException(
                    "status must be WON or LOST, but was " + status);
        }
        this.status = status;
    }

    /**
     * Returns how the game ended.
     *
     * @return {@link GameStatus#WON} or {@link GameStatus#LOST}, never {@code null}
     */
    public GameStatus getStatus() {
        return status;
    }
}
