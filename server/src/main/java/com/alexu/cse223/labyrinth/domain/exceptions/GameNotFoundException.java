package com.alexu.cse223.labyrinth.domain.exceptions;

/**
 * Thrown when a request names a game id that does not exist. The API maps it to a 404 response.
 */
public class GameNotFoundException extends RuntimeException {

    /**
     * Creates the exception with a message saying which game was not found.
     *
     * @param message the detail message, which the API returns to the client
     */
    public GameNotFoundException(String message) {
        super(message);
    }
}