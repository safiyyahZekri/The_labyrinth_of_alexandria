package com.alexu.cse223.labyrinth.domain.engine;

/**
 * Abstraction over a random number generator, so game logic can be tested
 * deterministically. Production code can use a live generator, while tests
 * can use a seeded one ({@link SeededRandomSource}) or a fixed stub.
 */
public interface RandomSource {

    /**
     * Returns a pseudo-random integer in the range {@code [0, bound)}.
     *
     * @param bound the exclusive upper bound; must be positive
     * @return a random int between 0 (inclusive) and {@code bound} (exclusive)
     * @throws IllegalArgumentException if {@code bound} is not positive
     */
    int nextInt(int bound);

    /**
     * Returns a pseudo-random double in the range {@code [0.0, 1.0)}.
     *
     * @return a random double between 0.0 (inclusive) and 1.0 (exclusive)
     */
    double nextDouble();

}