package com.alexu.cse223.labyrinth.facade.dto;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import java.util.List;

public record GameStateDto(
        String gameId,
        String playerName,
        String level,
        GameStatus status,
        int turn,
        Position hero,
        int lives,
        List<Position> enemies,
        List<Position> gems,
        List<GameEvent> events
) {}
