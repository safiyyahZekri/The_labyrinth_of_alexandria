package com.alexu.cse223.labyrinth.domain.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.Set;
import org.junit.jupiter.api.Test;

class EnemyStepRuleTest {

    private static final Maze MAZE = HardCodedMazes.fromRows("rule",
            "########",
            "#S...E##",
            "#.#W..##",
            "#.....##",
            "########",
            "########",
            "########",
            "########");

    private static final Position HERO = new Position(1, 3);
    private static final Position ENEMY = new Position(3, 1);

    @Test
    void takesALegalStep() {
        assertEquals(new Position(4, 1),
                EnemyStepRule.resolve(ENEMY, new Position(4, 1), HERO, MAZE, Set.of()));
    }

    @Test
    void staysWhenTheStrategyProposesToStay() {
        assertEquals(ENEMY, EnemyStepRule.resolve(ENEMY, ENEMY, HERO, MAZE, Set.of()));
        assertEquals(ENEMY, EnemyStepRule.resolve(ENEMY, null, HERO, MAZE, Set.of()));
    }

    @Test
    void staysInsteadOfJumping() {
        assertEquals(ENEMY, EnemyStepRule.resolve(ENEMY, new Position(5, 3), HERO, MAZE, Set.of()));
    }

    @Test
    void staysInsteadOfEnteringAWallAWellOrTheEntrance() {
        assertEquals(ENEMY, EnemyStepRule.resolve(ENEMY, new Position(3, 0), HERO, MAZE, Set.of()));
        assertEquals(ENEMY, EnemyStepRule.resolve(ENEMY, new Position(3, 2), HERO, MAZE, Set.of()));
        Position nextToEntrance = new Position(2, 1);
        assertEquals(nextToEntrance,
                EnemyStepRule.resolve(nextToEntrance, new Position(1, 1), HERO, MAZE, Set.of()));
    }

    @Test
    void staysInsteadOfSteppingOnAnotherEnemy() {
        assertEquals(ENEMY,
                EnemyStepRule.resolve(ENEMY, new Position(4, 1), HERO, MAZE, Set.of(new Position(4, 1))));
    }

    @Test
    void rejectsMissingArguments() {
        assertThrows(NullPointerException.class,
                () -> EnemyStepRule.resolve(null, ENEMY, HERO, MAZE, Set.of()));
        assertThrows(NullPointerException.class,
                () -> EnemyStepRule.resolve(ENEMY, ENEMY, HERO, MAZE, null));
    }
}
