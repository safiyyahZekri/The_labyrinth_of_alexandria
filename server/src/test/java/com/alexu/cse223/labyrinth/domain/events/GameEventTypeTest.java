package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * The API sends {@link GameEvent#getType()} to the client as the {@code type} of each event, and
 * the client reads these exact strings. The test pins them, so renaming an event class cannot
 * silently break the client.
 */
class GameEventTypeTest {

    private static final Position ORIGIN = new Position(0, 0);

    @Test
    void heroMovedIsNamedHeroMoved() {
        assertEquals("HeroMoved", new HeroMoved(1, ORIGIN, new Position(1, 0)).getType());
    }

    @Test
    void lifeLostIsNamedLifeLost() {
        assertEquals("LifeLost", new LifeLost(1, LifeLossCause.WELL, 2).getType());
    }

    @Test
    void gemCollectedIsNamedGemCollected() {
        assertEquals("GemCollected", new GemCollected(1, ORIGIN, 4).getType());
    }

    @Test
    void teleportedIsNamedTeleported() {
        assertEquals("Teleported", new Teleported(1, ORIGIN, new Position(5, 5)).getType());
    }

    @Test
    void gameEndedIsNamedGameEnded() {
        assertEquals("GameEnded", new GameEnded(1, GameStatus.WON).getType());
    }

    @Test
    void aNewKindOfEventGetsItsOwnNameWithoutAnyChangeToGameEvent() {
        class PoisonedGem extends GameEvent {
            PoisonedGem() {
                super(3);
            }
        }

        assertEquals("PoisonedGem", new PoisonedGem().getType());
    }
}
