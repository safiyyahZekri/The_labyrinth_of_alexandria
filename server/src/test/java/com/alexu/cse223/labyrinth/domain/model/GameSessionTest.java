package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GameSessionTest {

    private GameSession session;

    @BeforeEach
    void setUp() {
        session = new GameSession(
                "session-1",
                mock(Maze.class),
                new Hero(new Position(0, 0)),
                List.of(),
                List.of(),
                "EASY",
                mock(EnemyMovementStrategy.class)
        );
    }

    @Test
    void shouldStartInProgressAtTurnZero() {
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(0, session.getTurnNumber());
        assertEquals(0L, session.getElapsedMillis());
        assertFalse(session.isFinished());
    }

    @Test
    void shouldTransitionBetweenInProgressAndPausedOnPauseAndResume() {
        session.pause();
        assertEquals(GameStatus.PAUSED, session.getStatus());
        assertFalse(session.isFinished());

        session.resume();
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
    }

    @Test
    void shouldIgnorePauseOrResumeWhenGameIsAlreadyFinished() {
        session.markWon();
        session.pause();
        assertEquals(GameStatus.WON, session.getStatus());

        session.markLost();
        session.resume();
        assertEquals(GameStatus.LOST, session.getStatus());
        assertTrue(session.isFinished());
    }

    @Test
    void shouldAccumulateElapsedMillisOnlyWhileInProgress() {
        session.addElapsedMillis(400L);
        assertEquals(400L, session.getElapsedMillis());

        session.pause();
        session.addElapsedMillis(400L);
        assertEquals(400L, session.getElapsedMillis());

        session.resume();
        session.addElapsedMillis(150L);
        assertEquals(550L, session.getElapsedMillis());
    }
}