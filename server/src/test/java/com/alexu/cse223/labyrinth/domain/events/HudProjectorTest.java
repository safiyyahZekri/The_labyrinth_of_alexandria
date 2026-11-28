package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.events.LifeLossCause;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class HudProjectorTest {

    private HudProjector hud;

    @BeforeEach
    void setUp() {
        hud = new HudProjector(
                3,
                new Position(2, 2),
                "MEDIUM",
                List.of(new Position(2, 0), new Position(9, 9))
        );
    }

    @Test
    void shouldExposeInitialHudState() {
        assertEquals(3, hud.getLives());
        assertEquals(new Position(2, 2), hud.getPosition());
        assertEquals(0, hud.getTurn());
        assertEquals(0, hud.getGemsCollected());
        assertEquals("MEDIUM", hud.getLevel());
    }

    @Test
    void shouldUpdatePositionAndTurnOnHeroMoved() {
        hud.onEvent(new HeroMoved(1, new Position(2, 2), new Position(3, 2)));

        assertEquals(new Position(3, 2), hud.getPosition());
        assertEquals(1, hud.getTurn());
    }

    @Test
    void shouldUpdateLivesAndTurnOnLifeLost() {
        hud.onEvent(new LifeLost(2, LifeLossCause.WELL, 2));

        assertEquals(2, hud.getLives());
        assertEquals(2, hud.getTurn());
    }

    @Test
    void shouldIncrementGemsCollectedAndUpdateLivesOnGemCollected() {
        hud.onEvent(new GemCollected(3, new Position(3, 2), 4));

        assertEquals(1, hud.getGemsCollected());
        assertEquals(4, hud.getLives());
        assertEquals(3, hud.getTurn());
    }

    @Test
    void shouldUpdatePositionAndTurnOnTeleported() {
        hud.onEvent(new Teleported(4, new Position(3, 2), new Position(1, 4)));

        assertEquals(new Position(1, 4), hud.getPosition());
        assertEquals(4, hud.getTurn());
    }

    @Test
    void shouldUpdateTurnOnGameEnded() {
        hud.onEvent(new GameEnded(5, GameStatus.WON));

        assertEquals(5, hud.getTurn());
        assertEquals(3, hud.getLives());
    }

    @Test
    void shouldComputeCompassBearingInDegreesToNearestExit() {
        // From (2,2), nearest exit is (2,0) -> North (0 deg)
        assertEquals(0.0, hud.bearingToNearestExit(), 0.01);

        HudProjector east = new HudProjector(3, new Position(0, 0), "EASY", List.of(new Position(5, 0)));
        assertEquals(90.0, east.bearingToNearestExit(), 0.01);

        HudProjector south = new HudProjector(3, new Position(0, 0), "EASY", List.of(new Position(0, 5)));
        assertEquals(180.0, south.bearingToNearestExit(), 0.01);

        HudProjector west = new HudProjector(3, new Position(5, 0), "EASY", List.of(new Position(0, 0)));
        assertEquals(270.0, west.bearingToNearestExit(), 0.01);
    }
}