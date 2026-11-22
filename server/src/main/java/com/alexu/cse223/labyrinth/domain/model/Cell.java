package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * One square of the maze grid: where it is and what it is made of. Immutable.
 *
 * @param position where the cell sits in the grid
 * @param type     the terrain of the cell
 */
public record Cell(Position position, CellType type) {
    /**
     * Creates a cell.
     *
     * @throws NullPointerException if {@code position} or {@code type} is {@code null}
     */
    public Cell {
        Objects.requireNonNull(position, "position");
        Objects.requireNonNull(type, "type");
    }

    /**
     * Whether the hero may step onto this cell: everything except {@link CellType#WALL}.
     * Wells and loopholes count as walkable because the hero can enter them (and then
     * suffer or teleport). Rules that are stricter for enemies, who also avoid wells
     * and loopholes, belong to the enemy strategies, not here.
     *
     * @return {@code false} only for walls
     */
    public boolean isWalkable(){
        return type != CellType.WALL;
    }
}
