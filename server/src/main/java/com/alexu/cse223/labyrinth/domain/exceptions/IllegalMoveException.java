package com.alexu.cse223.labyrinth.domain.exceptions;

public class IllegalMoveException extends RuntimeException {
    public IllegalMoveException(String message) {
        super(message);
    }
}