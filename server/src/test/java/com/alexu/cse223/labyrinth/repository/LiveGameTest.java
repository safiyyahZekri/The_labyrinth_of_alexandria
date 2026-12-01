package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class LiveGameTest {

    @Test
    void shouldStoreAndExposeSessionEngineHudAndLog() {
        GameSession session = mock(GameSession.class);
        GameEngine engine = mock(GameEngine.class);
        HudProjector hud = mock(HudProjector.class);
        EventLog log = mock(EventLog.class);

        LiveGame liveGame = new LiveGame(session, engine, hud, log);

        assertSame(session, liveGame.session());
        assertSame(engine, liveGame.engine());
        assertSame(hud, liveGame.hud());
        assertSame(log, liveGame.log());
    }
}