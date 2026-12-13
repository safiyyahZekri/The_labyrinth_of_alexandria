package com.alexu.cse223.labyrinth.domain.model;

/**
 * One of the four moves the hero can make in a turn.
 *
 * <p>The grid uses array-style coordinates: x grows to the right and y grows
 * <em>downwards</em>, so {@link #UP} has a negative y offset. Diagonal moves do
 * not exist in this game.
 */
public enum Direction {
    /** One row up: y decreases by 1. */
    UP(0, -1),
    /** One row down: y increases by 1. */
    DOWN(0, 1),
    /** One column left: x decreases by 1. */
    LEFT(-1, 0),
    /** One column right: x increases by 1. */
    RIGHT(1, 0);

    private final int dx;
    private final int dy;

    Direction(int dx, int dy){
        this.dx = dx;
        this.dy = dy;
    }
    /**
     * Horizontal offset this direction adds to a position's x.
     *
     * @return -1, 0 or +1
     */
    public int dx(){
        return dx;
    }

    /**
     * Vertical offset this direction adds to a position's y (positive is down).
     *
     * @return -1, 0 or +1
     */
    public int dy(){
        return dy;
    }
}
