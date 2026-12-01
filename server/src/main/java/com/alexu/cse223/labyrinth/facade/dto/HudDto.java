package com.alexu.cse223.labyrinth.facade.dto;
import com.alexu.cse223.labyrinth.domain.model.Position;

public record HudDto(
        int lives,
        Position position,
        int turn,
        double bearingDegrees,
        int gemsCollected,
        String level
) {}
