package com.alexu.cse223.labyrinth.domain.model;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class HeroTest {

    @Test
    void shouldStartWithThreeLivesAndZeroGemsAtStartPosition() {
        Position start = new Position(1, 1);
        Hero hero = new Hero(start);

        assertEquals(start, hero.getPosition());
        assertEquals(3, hero.getLives());
        assertEquals(0, hero.getGemsCollected());
        assertTrue(hero.isAlive());
    }

    @Test
    void shouldCapLivesAtFiveWhenGainingLife() {
        Hero hero = new Hero(new Position(0, 0));
        hero.gainLife();
        hero.gainLife();
        hero.gainLife();

        assertEquals(5, hero.getLives());
    }

    @Test
    void shouldNotDropLivesBelowZeroAndBecomeDeadAtZero() {
        Hero hero = new Hero(new Position(0, 0));
        hero.loseLife();
        hero.loseLife();
        hero.loseLife();
        hero.loseLife();

        assertEquals(0, hero.getLives());
        assertFalse(hero.isAlive());
    }

    @Test
    void shouldMoveToTargetPosition() {
        Hero hero = new Hero(new Position(1, 1));
        Position next = new Position(1, 2);

        hero.moveTo(next);

        assertEquals(next, hero.getPosition());
    }
}