package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.testsupport.MutableClock;
import org.junit.jupiter.api.Test;

/** The builder's {@code clock(...)} option: what it gives the session, and what happens without it. */
class GameSessionBuilderClockTest {

    private static final EnemyMovementStrategy STAY_STILL = (enemy, hero, maze, random) -> enemy.getPosition();

    private static GameSessionBuilder baseBuilder() {
        Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);
        return new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(maze)
                .level("EASY", STAY_STILL)
                .seed(42L);
    }

    @Test
    void aSessionBuiltWithAClockMeasuresElapsedTimeFromTheMomentItIsBuilt() {
        MutableClock clock = new MutableClock();
        GameSession session = baseBuilder().clock(clock).build();

        assertEquals(0L, session.getElapsedMillis());
        clock.advanceMillis(1_234);
        assertEquals(1_234L, session.getElapsedMillis());

        session.pause();
        clock.advanceMillis(9_999);
        assertEquals(1_234L, session.getElapsedMillis());
    }

    @Test
    void aSessionBuiltWithoutAClockHasAManualClockThatStaysAtZero() {
        GameSession session = baseBuilder().build();
        assertEquals(0L, session.getElapsedMillis());
        session.addElapsedMillis(75);
        assertEquals(75L, session.getElapsedMillis());
    }

    @Test
    void clockRejectsNullAndReturnsTheBuilderForChaining() {
        GameSessionBuilder builder = baseBuilder();
        assertThrows(NullPointerException.class, () -> builder.clock(null));
        assertSame(builder, builder.clock(new MutableClock()));
    }
}
