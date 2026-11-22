package com.alexu.cse223.labyrinth.domain.model;

public class InvalidMazeException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    /**
     * Creates the exception.
     *
     * @param message which rule was broken and where
     */
    public InvalidMazeException(String message){
        super(message);
    }
}
