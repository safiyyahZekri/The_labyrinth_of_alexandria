package com.alexu.cse223.labyrinth.facade.dto;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * The layout of a maze as the API returns it, so a client can draw the board. It holds only the
 * fixed terrain: where heroes, enemies and gems are is part of a game's state, not of the maze.
 *
 * @param id     the id of the maze, as listed by the maze summaries
 * @param width  the number of cells across the maze
 * @param height the number of cells down the maze
 * @param cells  the terrain row by row: {@code cells.get(y).get(x)} is the type of the cell in
 *               column {@code x} of row {@code y}, with (0, 0) at the top left. There are
 *               {@code height} rows of {@code width} cells each. The lists cannot be modified
 */
public record MazeLayoutDto(
        String id,
        int width,
        int height,
        List<List<CellType>> cells
) {

    /**
     * Creates the layout and makes its cell lists unmodifiable.
     *
     * @throws NullPointerException if {@code id} or {@code cells} is {@code null}
     */
    public MazeLayoutDto {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(cells, "cells");
        cells = cells.stream().map(List::copyOf).toList();
    }

    /**
     * Reads the terrain of a maze into a layout.
     *
     * @param maze the maze to describe; must not be {@code null}
     * @return the layout of {@code maze}
     * @throws NullPointerException if {@code maze} is {@code null}
     */
    public static MazeLayoutDto from(Maze maze) {
        Objects.requireNonNull(maze, "maze");
        List<List<CellType>> rows = new ArrayList<>(maze.getHeight());
        for (int y = 0; y < maze.getHeight(); y++) {
            List<CellType> row = new ArrayList<>(maze.getWidth());
            for (int x = 0; x < maze.getWidth(); x++) {
                row.add(maze.cellAt(new Position(x, y)).type());
            }
            rows.add(row);
        }
        return new MazeLayoutDto(maze.getId(), maze.getWidth(), maze.getHeight(), rows);
    }
}
