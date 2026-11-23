package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class GameSessionTest {

    @Test
    void shouldInitializeInProgressWithZeroTurnsAndElapsedTime() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s1", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(0, session.getTurnNumber());
        assertEquals(0L, session.getElapsedMillis());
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
    void shouldIncrementTurnWithNextTurn() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s3", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        assertEquals(1, session.nextTurn());
        assertEquals(2, session.nextTurn());
        assertEquals(2, session.getTurnNumber());
    }

    @Test
    void shouldReportFinishedWhenMarkedWonOrLost() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s4", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        session.markWon();
        assertEquals(GameStatus.WON, session.getStatus());
        assertTrue(session.isFinished());

        session.markLost();
        assertEquals(GameStatus.LOST, session.getStatus());
        assertTrue(session.isFinished());
    }

    @Test
    void shouldCountElapsedMillisOnlyWhenInProgress() {
        Maze maze = mock(Maze.class);
        GameSession session = new GameSession(
                "s5", maze, new Hero(new Position(0, 0)),
                List.of(), List.of(), "EASY", mock(EnemyMovementStrategy.class)
        );

        session.addElapsedMillis(500L);
        assertEquals(500L, session.getElapsedMillis());

        session.pause();
        session.addElapsedMillis(500L);
        assertEquals(500L, session.getElapsedMillis());

        session.resume();
        session.addElapsedMillis(250L);
        assertEquals(750L, session.getElapsedMillis());

        session.markWon();
        session.addElapsedMillis(500L);
        assertEquals(750L, session.getElapsedMillis());
    }

    @Test
    void shouldManageGemsViaAddAndRemoveAndExposeReadOnlyLists() {
        Maze maze = mock(Maze.class);
        Enemy enemy = new Enemy(new Position(2, 2));
        Gem initialGem = new Gem(new Position(1, 1));
        Gem addedGem = new Gem(new Position(3, 3));
        GameSession session = new GameSession(
                "s6", maze, new Hero(new Position(0, 0)),
                List.of(enemy), List.of(initialGem), "EASY", mock(EnemyMovementStrategy.class)
        );

        session.addGem(addedGem);
        assertEquals(2, session.getGems().size());
        assertTrue(session.getGems().contains(addedGem));

        session.removeGem(initialGem);
        assertEquals(List.of(addedGem), session.getGems());

        assertThrows(UnsupportedOperationException.class, () -> session.getGems().clear());
        assertThrows(UnsupportedOperationException.class, () -> session.getEnemies().clear());
    }
}