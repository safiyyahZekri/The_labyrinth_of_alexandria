package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.testsupport.MutableClock;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Elapsed-time behaviour of {@link GameSession}, driven by a clock the test moves by hand. */
class GameSessionClockTest {

    private static final EnemyMovementStrategy STAY_STILL = (enemy, hero, maze, random) -> enemy.getPosition();

    private MutableClock clock;
    private GameSession session;

    @BeforeEach
    void setUp() {
        clock = new MutableClock();
        session = newSession(clock);
    }

    private static GameSession newSession(MutableClock clock) {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        return new GameSession("s1", maze, new Hero(maze.getEntrance()), List.of(), List.of(),
                "EASY", STAY_STILL, clock);
    }

    @Test
    void startsAtZeroAndFollowsTheClockWhileInProgress() {
        assertEquals(0L, session.getElapsedMillis());

        clock.advanceMillis(1_500);
        assertEquals(1_500L, session.getElapsedMillis());

        clock.advanceMillis(500);
        assertEquals(2_000L, session.getElapsedMillis());
    }

    @Test
    void readingTheElapsedTimeDoesNotChangeIt() {
        clock.advanceMillis(700);
        assertEquals(700L, session.getElapsedMillis());
        assertEquals(700L, session.getElapsedMillis());
    }

    @Test
    void pauseFreezesTheClockAndResumeStartsItAgain() {
        clock.advanceMillis(1_000);
        session.pause();
        assertEquals(GameStatus.PAUSED, session.getStatus());

        clock.advanceMillis(60_000);
        assertEquals(1_000L, session.getElapsedMillis(), "paused time must not count");

        session.resume();
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(1_000L, session.getElapsedMillis(), "resuming must not add the paused minute");

        clock.advanceMillis(250);
        assertEquals(1_250L, session.getElapsedMillis());
    }

    @Test
    void pausingTwiceOrResumingWhenNotPausedChangesNothing() {
        clock.advanceMillis(400);
        session.resume();
        clock.advanceMillis(100);
        assertEquals(500L, session.getElapsedMillis(), "resume while running must not restart the clock");

        session.pause();
        clock.advanceMillis(5_000);
        session.pause();
        clock.advanceMillis(5_000);
        assertEquals(500L, session.getElapsedMillis(), "a second pause must not add anything");
    }

    @Test
    void winningFreezesTheClock() {
        clock.advanceMillis(2_000);
        session.markWon();

        clock.advanceMillis(10_000);
        assertEquals(2_000L, session.getElapsedMillis());
        assertEquals(GameStatus.WON, session.getStatus());
    }

    @Test
    void losingFreezesTheClock() {
        clock.advanceMillis(3_000);
        session.markLost();

        clock.advanceMillis(10_000);
        assertEquals(3_000L, session.getElapsedMillis());
        assertEquals(GameStatus.LOST, session.getStatus());
    }

    @Test
    void finishingWhilePausedKeepsThePausedTotal() {
        clock.advanceMillis(1_200);
        session.pause();
        clock.advanceMillis(9_000);
        session.markWon();

        clock.advanceMillis(9_000);
        assertEquals(1_200L, session.getElapsedMillis());
    }

    @Test
    void aFinishedGameCannotBeResumedToTickAgain() {
        clock.advanceMillis(800);
        session.markWon();
        session.resume();
        clock.advanceMillis(5_000);
        assertEquals(800L, session.getElapsedMillis());
    }

    @Test
    void aClockThatJumpsBackwardsNeverGivesNegativeTime() {
        clock.advanceMillis(1_000);
        session.pause();
        session.resume();

        clock.advanceMillis(-5_000);
        assertEquals(1_000L, session.getElapsedMillis(), "a backward jump counts as zero, not negative");

        session.pause();
        assertTrue(session.getElapsedMillis() >= 0L);
    }

    @Test
    void manualAdditionsStillWorkWithAClockAndIgnoreBadValues() {
        session.addElapsedMillis(300);
        session.addElapsedMillis(0);
        session.addElapsedMillis(-50);
        assertEquals(300L, session.getElapsedMillis());

        session.pause();
        session.addElapsedMillis(999);
        assertEquals(300L, session.getElapsedMillis(), "no manual time while paused");
    }

    @Test
    void aSessionWithoutAClockOnlyMovesThroughAddElapsedMillis() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        GameSession manual = new GameSession("m1", maze, new Hero(maze.getEntrance()), List.of(), List.of(),
                "EASY", STAY_STILL);
        clock.advanceMillis(10_000);
        assertEquals(0L, manual.getElapsedMillis());

        manual.addElapsedMillis(250);
        assertEquals(250L, manual.getElapsedMillis());

        manual.pause();
        manual.resume();
        manual.markWon();
        assertEquals(250L, manual.getElapsedMillis());
    }

    @Test
    void twoSessionsKeepSeparateTime() {
        GameSession other = newSession(clock);
        clock.advanceMillis(1_000);
        other.pause();
        clock.advanceMillis(1_000);

        assertEquals(2_000L, session.getElapsedMillis());
        assertEquals(1_000L, other.getElapsedMillis());
    }

    @Test
    void theSessionIsFinishedOnlyAfterAWinOrALoss() {
        assertEquals(false, session.isFinished());
        session.pause();
        assertEquals(false, session.isFinished(), "paused is not finished");
        session.resume();
        session.markWon();
        assertEquals(true, session.isFinished());

        GameSession lost = newSession(clock);
        lost.markLost();
        assertEquals(true, lost.isFinished());
    }
}
