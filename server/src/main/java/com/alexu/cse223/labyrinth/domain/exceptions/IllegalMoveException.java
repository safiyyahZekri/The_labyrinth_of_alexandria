package com.alexu.cse223.labyrinth.domain.exceptions;

/**
 * Thrown when the hero is told to move to a cell the rules do not allow, such as a wall or a
 * cell outside the maze. The API maps it to a 400 response.
 */
public class IllegalMoveException extends RuntimeException {

    /**
     * Creates the exception with a message describing why the move is not allowed.
     *
     * @param message the detail message, which the API returns to the client
     */
    public IllegalMoveException(String message) {
        super(message);
    }
}