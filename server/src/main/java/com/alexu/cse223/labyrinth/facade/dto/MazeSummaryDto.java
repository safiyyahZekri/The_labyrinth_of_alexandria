package com.alexu.cse223.labyrinth.facade.dto;

/**
 * A short description of a maze a game can be started on, as listed by the API.
 *
 * @param id             the id of the maze, which is what {@code startGame} expects as {@code mazeId}
 * @param width          the number of cells across the maze
 * @param height         the number of cells down the maze
 * @param pathDifficulty how hard the path is to walk, without enemies (see
 *                       {@link com.alexu.cse223.labyrinth.domain.model.PathDifficulty#score()});
 *                       higher is harder
 */
public record MazeSummaryDto(
        String id,
        int width,
        int height,
        int pathDifficulty
) {}
