package com.alexu.cse223.labyrinth.testsupport;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/**
 * A {@link Clock} for tests that only moves when the test says so. With it, "five seconds
 * pass" is one line of code instead of {@code Thread.sleep(5000)}, so time-based tests are
 * instant and never flaky.
 */
public final class MutableClock extends Clock {

    private Instant now;

    /** Creates a clock frozen at a fixed starting moment. */
    public MutableClock() {
        this.now = Instant.parse("2026-01-01T00:00:00Z");
    }

    /**
     * Moves the clock by the given amount.
     *
     * @param millis how far to move; a negative value moves the clock backwards
     */
    public void advanceMillis(long millis) {
        now = now.plusMillis(millis);
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public Instant instant() {
        return now;
    }
}
