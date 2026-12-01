package com.alexu.cse223.labyrinth.api;

public record StartGameRequest(
        String playerName,
        String mazeId,
        String level,
        Long seed
) {}