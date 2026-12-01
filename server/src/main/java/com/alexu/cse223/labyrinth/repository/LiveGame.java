package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.model.GameSession;

public record LiveGame(
        GameSession session,
        GameEngine engine,
        HudProjector hud,
        EventLog log
) {}