package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * An immutable (x, y) coordinate on the maze grid.
 *
 * <p>The top-left cell is (0, 0); x is the column and y is the row. A
 * {@code Position} is only a coordinate: it may lie outside the maze (for
 * example after stepping past the edge, giving negative values), and it is
 * {@link Maze#isInside(Position)} that decides whether it is a real cell.
 * Being a record, it has value-based {@code equals}/{@code hashCode}, so it is
 * safe to use as a key in sets and maps (the BFS relies on this).
 *
 * @param x column index, 0 for the leftmost column
 * @param y row index, 0 for the top row
 */
public record Position(int x, int y) {
    /**
     * Returns the position one step away in the given direction. Does not check
     * the maze bounds, so the result may be outside the grid.
     *
     * @param direction the step to take; must not be {@code null}
     * @return a new position; this instance is never modified
     * @throws NullPointerException if {@code direction} is {@code null}
     */
    public Position move(Direction direction){
        Objects.requireNonNull(direction, "direction");
        return new Position(x+direction.dx(), y+direction.dy());
    }
    /**
     * Manhattan (taxicab) distance: the number of orthogonal steps between the
     * two positions if there were no walls. Used by the medium enemy strategy
     * to decide whether the hero is within its sensing radius.
     *
     * @param other the position to measure to; must not be {@code null}
     * @return a value &gt;= 0, and 0 only when both positions are equal
     * @throws NullPointerException if {@code other} is {@code null}
     */
    public int manhattanDistance(Position other){
        Objects.requireNonNull(other, "other");
        return Math.abs(x- other.x)+ Math.abs(y- other.y);
    }
}
