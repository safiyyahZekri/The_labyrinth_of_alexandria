package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.model.GameSession;

/**
 * LiveGame
 * @param session
 * @param engine
 * @param hud
 * @param log
 * @param seed
 * @param playerName
 */
public record LiveGame(
        GameSession session,
        GameEngine engine,
        HudProjector hud,
        EventLog log,
        String playerName,
        Long seed
) 
{
        public LiveGame(GameSession session, GameEngine engine, HudProjector hud, EventLog log) {
                this(session, engine, hud, log, null, null);
        }
}