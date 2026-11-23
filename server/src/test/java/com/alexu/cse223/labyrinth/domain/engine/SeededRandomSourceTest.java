package com.alexu.cse223.labyrinth.domain.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Random;

import org.junit.jupiter.api.Test;

class SeededRandomSourceTest {

    @Test 
    public void EqualSeedEualIntegerValues() {

        RandomSource rand = new SeededRandomSource(2006);
        Random random = new  Random(2006);        

        assertEquals(random.nextInt(),rand.nextInt());

    }

    @Test 
    public void EqualSeedEualDoubleValues() {

        Random random = new Random(2006);
        RandomSource rand = new SeededRandomSource(2006);
    
        assertEquals(random.nextDouble(), rand.nextDouble());
    }


}
