package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GameSessionTest {

    @Test
    void shouldInitializeInProgressWithZeroTurns() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s1", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(0, session.getTurnNumber());
        assertFalse(session.isFinished());
    }

    @Test
    void shouldPauseAndResumeWhenInProgress() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s2", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        session.pause();
        assertEquals(GameStatus.PAUSED, session.getStatus());
        assertFalse(session.isFinished());

        session.resume();
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
    }

    @Test
    void shouldReportFinishedWhenWonOrLost() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s3", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        session.setStatus(GameStatus.WON);
        assertTrue(session.isFinished());

        session.setStatus(GameStatus.LOST);
        assertTrue(session.isFinished());
    }
}