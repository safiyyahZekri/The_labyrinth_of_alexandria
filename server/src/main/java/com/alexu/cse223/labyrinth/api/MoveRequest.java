package com.alexu.cse223.labyrinth.api;
import com.alexu.cse223.labyrinth.domain.model.Direction;

public record MoveRequest(
        Direction direction
) {}