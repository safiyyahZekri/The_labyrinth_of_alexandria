package com.alexu.cse223.labyrinth.domain.engine;

import java.util.Random;

/**
 * A {@link RandomSource} backed by {@link java.util.Random} with a fixed seed.
 * Two instances created with the same seed produce the same sequence of values,
 * which makes games and tests reproducible.
 */
public class SeededRandomSource implements RandomSource{

    private final Random random;

    /**
     * Creates a random source whose sequence is fully determined by the seed.
     *
     * @param seed the seed for the underlying generator
     */
    public SeededRandomSource(long seed){
        this.random = new Random(seed);
    }   

    /**
     * Returns the next pseudo-random integer in the range {@code [0, bound)}.
     *
     * @param bound the exclusive upper bound; must be positive
     * @return a random int between 0 (inclusive) and {@code bound} (exclusive)
     * @throws IllegalArgumentException if {@code bound} is not positive
     */
    @Override 
    public int nextInt(int bound){
        return random.nextInt(bound);
    }

    /**
     * Returns the next pseudo-random double in the range {@code [0.0, 1.0)}.
     *
     * @return a random double between 0.0 (inclusive) and 1.0 (exclusive)
     */
    @Override 
    public double nextDouble(){
        return random.nextDouble();
    }
    
}