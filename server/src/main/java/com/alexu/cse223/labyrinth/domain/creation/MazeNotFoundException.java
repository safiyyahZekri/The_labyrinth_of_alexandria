package com.alexu.cse223.labyrinth.domain.creation;

/**
 * Thrown when a game is asked for with a maze id that is not in the catalogue. The API answers
 * it with 404 Not Found.
 */
public class MazeNotFoundException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    /**
     * Creates the exception, with a message that names the missing id.
     *
     * @param id the id that was asked for; may be {@code null}, which the message then shows
     */
    public MazeNotFoundException(String id){
        super("No maze with id '"+ id+ "'");
    }
    
}
