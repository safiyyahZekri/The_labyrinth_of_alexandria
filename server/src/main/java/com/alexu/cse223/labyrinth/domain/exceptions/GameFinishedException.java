package com.alexu.cse223.labyrinth.domain.exceptions;

/**
 * Thrown when a move is sent to a game that is already over or paused, so it cannot accept
 * turns. The API maps it to a 409 response.
 */
public class GameFinishedException extends RuntimeException {

    /**
     * Creates the exception with a message describing why the game cannot accept the move.
     *
     * @param message the detail message, which the API returns to the client
     */
    public GameFinishedException(String message) {
        super(message);
    }
}