package com.alexu.cse223.labyrinth.domain.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Random;

import org.junit.jupiter.api.Test;

/**
 * Tests for {@link SeededRandomSource}.
 */
class SeededRandomSourceTest {

    /**
     * Verifies that a {@link SeededRandomSource} produces the same sequence of
     * integers as a {@link Random} created with the same seed.
     */
    @Test
    public void equalSeedGivesEqualIntegerValues() {

        RandomSource rand = new SeededRandomSource(2006);
        Random random = new Random(2006);

        for (int i = 0; i < 100; i++) {
            assertEquals(random.nextInt(5), rand.nextInt(5), "mismatch at call " + i);
        }
    }

    /**
     * Verifies that a {@link SeededRandomSource} produces the same sequence of
     * doubles as a {@link Random} created with the same seed.
     */
    @Test
    public void equalSeedGivesEqualDoubleValues() {

        Random random = new Random(2006);
        RandomSource rand = new SeededRandomSource(2006);

        for (int i = 0; i < 100; i++) {
            assertEquals(random.nextDouble(), rand.nextDouble(), "mismatch at call " + i);
        }
    }

    /**
     * Verifies that {@link SeededRandomSource#nextInt(int)} rejects a bound
     * that is zero or negative.
     */
    @Test
    public void nextIntRejectsNonPositiveBound() {

        RandomSource rand = new SeededRandomSource(2006);

        assertThrows(IllegalArgumentException.class, () -> rand.nextInt(0));
        assertThrows(IllegalArgumentException.class, () -> rand.nextInt(-5));
    }

}