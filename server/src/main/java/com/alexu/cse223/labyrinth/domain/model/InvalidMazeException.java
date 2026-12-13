package com.alexu.cse223.labyrinth.domain.model;

/**
 * Thrown when a maze breaks a rule of the assignment: wrong size, not rectangular, not exactly
 * one entrance, no exit, unmatched loopholes, or an exit the entrance cannot reach. Maze loading
 * stops at the first broken rule, so an invalid maze never reaches a game.
 */
public class InvalidMazeException extends RuntimeException {
    private static final long serialVersionUID = 1L;
    /**
     * Creates the exception with a message for the person who wrote the maze.
     *
     * @param message which rule was broken and where
     */
    public InvalidMazeException(String message){
        super(message);
    }
}
