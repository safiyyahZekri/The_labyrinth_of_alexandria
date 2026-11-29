package com.alexu.cse223.labyrinth.api;

public record ErrorResponse(
        int status,
        String error,
        String message
) {}
