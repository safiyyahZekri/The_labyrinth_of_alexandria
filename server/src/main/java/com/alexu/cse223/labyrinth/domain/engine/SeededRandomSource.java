package com.alexu.cse223.labyrinth.domain.engine;

import java.util.Random;

public class SeededRandomSource implements RandomSource{

    private final Random random;

    public SeededRandomSource(long seed){
        this.random = new Random(seed);
    }   

    @Override 
    public int nextInt(){
        return random.nextInt();
    }

    @Override 
    public double nextDouble(){
        return random.nextDouble();
    }
    
}
