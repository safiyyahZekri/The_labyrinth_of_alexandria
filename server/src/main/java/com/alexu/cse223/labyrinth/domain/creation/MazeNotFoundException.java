package com.alexu.cse223.labyrinth.domain.creation;

public class MazeNotFoundException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    /**
     * Creates the exception.
     *
     * @param id the id that was asked for
     */
    public MazeNotFoundException(String id){
        super("No maze with id '"+ id+ "'");
    }
    
}
