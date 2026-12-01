package com.alexu.cse223.labyrinth.api;

/**
 * The request body for starting a game, sent to {@code POST /api/games}.
 *
 * @param playerName the player's name; must not be {@code null} or blank
 * @param mazeId     the id of the maze to play, as listed by {@code GET /api/mazes}
 * @param level      the level name, such as {@code "EASY"}; must be a level the server knows
 * @param seed       the seed that makes the game replay identically, or {@code null} to let
 *                   the server choose one
 */
public record StartGameRequest(
        String playerName,
        String mazeId,
        String level,
        Long seed
) {}