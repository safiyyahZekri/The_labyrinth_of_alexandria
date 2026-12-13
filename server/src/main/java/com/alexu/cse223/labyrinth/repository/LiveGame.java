package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.model.GameSession;

/**
 * Everything that makes up one running game, so a repository stores a single object per game.
 *
 * @param session    the game state: maze, hero, enemies, gems, status and turn
 * @param engine     the turn engine bound to that session
 * @param hud        the observer that mirrors the HUD values from the engine's events
 * @param log        the observer that records every event of the game
 * @param playerName the name the player entered, or {@code null} if none was given
 * @param seed       the seed the game was created with, reused by a restart so the game
 *                   replays identically, or {@code null} if it is not known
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
        /**
         * Creates a live game without a player name or seed, for games built directly (as in tests).
         * A restart of such a game draws a new seed, so it does not replay the same game.
         *
         * @param session the game's state
         * @param engine  the engine that plays its turns
         * @param hud     the observer that keeps the HUD values
         * @param log     the observer that records every event
         */
        public LiveGame(GameSession session, GameEngine engine, HudProjector hud, EventLog log) {
                this(session, engine, hud, log, null, null);
        }
}