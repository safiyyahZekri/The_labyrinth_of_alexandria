package com.alexu.cse223.labyrinth.domain.strategy;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Tests for {@link StrategyRegistry}. */
class StrategyRegistryTest {

    /** A made-up 4th difficulty: the only thing needed for a new level is one new class... */
    private static final class NightmareStrategy implements EnemyMovementStrategy {
        @Override
        public Position nextMove(Enemy e, Position hero, Maze maze, RandomSource random) {
            return e.getPosition();
        }
    }

    @Test
    void knowsTheThreeBuiltInLevels() {
        StrategyRegistry registry = new StrategyRegistry();

        assertInstanceOf(RandomWalkStrategy.class, registry.get("EASY"));
        assertInstanceOf(GreedyChaseStrategy.class, registry.get("MEDIUM"));
        assertInstanceOf(ShortestPathChaseStrategy.class, registry.get("HARD"));
    }

    @Test
    void levelsIsAnOrderedSetWithEasyMediumHard() {
        Set<String> levels = new StrategyRegistry().levels();

        assertEquals(List.of("EASY", "MEDIUM", "HARD"), List.copyOf(levels));
    }

    @Test
    void aFourthLevelNeedsOnlyOneRegisterCall() {
        StrategyRegistry registry = new StrategyRegistry();
        NightmareStrategy nightmare = new NightmareStrategy();

        registry.register("NIGHTMARE", nightmare); // the one and only line that changes

        assertSame(nightmare, registry.get("NIGHTMARE"));
        assertEquals(List.of("EASY", "MEDIUM", "HARD", "NIGHTMARE"), List.copyOf(registry.levels()));
        // the built-in levels are untouched
        assertInstanceOf(RandomWalkStrategy.class, registry.get("EASY"));
        assertInstanceOf(GreedyChaseStrategy.class, registry.get("MEDIUM"));
        assertInstanceOf(ShortestPathChaseStrategy.class, registry.get("HARD"));
    }

    @Test
    void levelNamesIgnoreCaseAndSurroundingSpaces() {
        StrategyRegistry registry = new StrategyRegistry();

        assertSame(registry.get("EASY"), registry.get("easy"));
        assertSame(registry.get("EASY"), registry.get("  Easy "));
    }

    @Test
    void unknownOrNullLevelGivesNull() {
        StrategyRegistry registry = new StrategyRegistry();

        assertNull(registry.get("IMPOSSIBLE"));
        assertNull(registry.get(null));
    }

    @Test
    void registeringAnExistingLevelReplacesItButKeepsItsPosition() {
        StrategyRegistry registry = new StrategyRegistry();
        NightmareStrategy replacement = new NightmareStrategy();

        registry.register("medium", replacement);

        assertSame(replacement, registry.get("MEDIUM"));
        assertEquals(List.of("EASY", "MEDIUM", "HARD"), List.copyOf(registry.levels()));
    }

    @Test
    void registerRejectsBadArguments() {
        StrategyRegistry registry = new StrategyRegistry();

        assertThrows(IllegalArgumentException.class, () -> registry.register(null, new NightmareStrategy()));
        assertThrows(IllegalArgumentException.class, () -> registry.register("  ", new NightmareStrategy()));
        assertThrows(NullPointerException.class, () -> registry.register("X", null));
    }

    @Test
    void levelsReturnsACopy() {
        StrategyRegistry registry = new StrategyRegistry();
        Set<String> levels = registry.levels();

        levels.add("HACKED");

        assertNotSame(levels, registry.levels());
        assertNull(registry.get("HACKED"));
        assertEquals(3, registry.levels().size());
    }
}
