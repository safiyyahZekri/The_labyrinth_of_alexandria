package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Complements {@code GameSessionBuilderTest} with the builder paths it does not reach: gem
 * placement, setter validation, the optional id, partial configuration, and a maze with too few
 * free cells. Also covers {@link HardCodedMazes} lookups, which live in the same package.
 */
class GameSessionBuilderEdgeCaseTest {

    private static final String[] ROWS = {
        "########",
        "#S.....#",
        "#.W....#",
        "#..1...#",
        "#......#",
        "#....1.#",
        "#.....E#",
        "########"
    };
    /** Only two FLOOR cells: (2,1) and (3,1). */
    private static final String[] CORRIDOR = {
        "########",
        "#S..E###",
        "########",
        "########",
        "########",
        "########",
        "########",
        "########"
    };

    private int enemiesCreated;
    private int gemsCreated;
    private Maze maze;

    private final InhabitantFactory factory = new InhabitantFactory() {
        @Override
        public Enemy createEnemy(Position p) {
            enemiesCreated++;
            return new Enemy(p);
        }

        @Override
        public Gem createGem(Position p) {
            gemsCreated++;
            return new Gem(p);
        }
    };
    private final EnemyMovementStrategy strategy = (e, hero, m, r) -> e.getPosition();

    @BeforeEach
    void setUp() {
        maze = HardCodedMazes.fromRows("test-maze", ROWS);
    }

    private GameSessionBuilder builder() {
        return new GameSessionBuilder(factory).maze(maze).level("EASY", strategy).seed(1L);
    }

    // ---------------------------------------------------------------- gems

    @Test
    void gemRateOneFillsEveryGemSlotOnDistinctFreeFloorCells() {
        GameSession session = builder().gemRate(1.0).maxGems(3).build();

        assertEquals(3, session.getGems().size());
        assertEquals(3, gemsCreated);
        assertAllOnDistinctFloorCells(session);
    }

    @Test
    void gemRateZeroPlacesNoGems() {
        GameSession session = builder().gemRate(0.0).maxGems(3).build();

        assertTrue(session.getGems().isEmpty());
        assertEquals(0, gemsCreated);
    }

    @Test
    void zeroMaxGemsPlacesNoGemsEvenAtRateOne() {
        GameSession session = builder().gemRate(1.0).maxGems(0).build();

        assertTrue(session.getGems().isEmpty());
    }

    @Test
    void gemPlacementStopsWhenNoFreeCellIsLeft() {
        maze = HardCodedMazes.fromRows("corridor", CORRIDOR);

        GameSession session = builder().enemyCount(1).gemRate(1.0).maxGems(5).build();

        assertEquals(1, session.getEnemies().size());
        assertEquals(1, session.getGems().size());
        assertAllOnDistinctFloorCells(session);
    }

    // ---------------------------------------------------------------- enemies

    @Test
    void zeroEnemiesIsAllowed() {
        GameSession session = builder().enemyCount(0).build();

        assertTrue(session.getEnemies().isEmpty());
        assertEquals(0, enemiesCreated);
    }

    @Test
    void asManyEnemiesAsFreeCellsIsAllowed() {
        maze = HardCodedMazes.fromRows("corridor", CORRIDOR);

        GameSession session = builder().enemyCount(2).maxGems(0).build();

        assertEquals(2, session.getEnemies().size());
    }

    @Test
    void moreEnemiesThanFreeCellsIsRejectedWithAHelpfulMessage() {
        maze = HardCodedMazes.fromRows("corridor", CORRIDOR);

        IllegalStateException e = assertThrows(IllegalStateException.class,
                () -> builder().enemyCount(3).build());

        assertTrue(e.getMessage().contains("corridor"), e.getMessage());
        assertTrue(e.getMessage().contains("3"), e.getMessage());
        assertEquals(0, enemiesCreated);
    }

    @Test
    void inhabitantsOnlyEverStartOnPlainFloorForManySeeds() {
        for (long seed = 0; seed < 200; seed++) {
            GameSession session = builder().seed(seed).enemyCount(4).maxGems(5).gemRate(0.5).build();
            assertEquals(4, session.getEnemies().size());
            assertAllOnDistinctFloorCells(session);
        }
    }

    // ---------------------------------------------------------------- id

    @Test
    void explicitIdIsUsedForTheSession() {
        assertEquals("game-1", builder().id("game-1").build().getId());
    }

    @Test
    void generatedIdsAreNotBlankAndDiffer() {
        String first = builder().build().getId();
        String second = builder().build().getId();

        assertFalse(first.isBlank());
        assertNotEquals(first, second);
    }

    @Test
    void nullOrBlankIdIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> builder().id(null));
        assertThrows(IllegalArgumentException.class, () -> builder().id(""));
        assertThrows(IllegalArgumentException.class, () -> builder().id("   "));
    }

    // ---------------------------------------------------------------- validation

    @Test
    void gemRateOutsideZeroToOneOrNotANumberIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> builder().gemRate(-0.1));
        assertThrows(IllegalArgumentException.class, () -> builder().gemRate(1.1));
        assertThrows(IllegalArgumentException.class, () -> builder().gemRate(Double.NaN));
    }

    @Test
    void gemRateBoundsThemselvesAreAccepted() {
        assertDoesNotThrow(() -> builder().gemRate(0.0));
        assertDoesNotThrow(() -> builder().gemRate(1.0));
    }

    @Test
    void negativeMaxGemsOrEnemyCountIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> builder().maxGems(-1));
        assertThrows(IllegalArgumentException.class, () -> builder().enemyCount(-1));
    }

    @Test
    void levelWithOnlyAnameOrOnlyAStrategyIsReportedAsMissing() {
        assertThrows(IllegalStateException.class,
                () -> new GameSessionBuilder(factory).maze(maze).level("EASY", null).build());
        assertThrows(IllegalStateException.class,
                () -> new GameSessionBuilder(factory).maze(maze).level(null, strategy).build());
    }

    // ---------------------------------------------------------------- HardCodedMazes (same package)

    @Test
    void unknownMazeIdIsReportedAsMazeNotFound() {
        MazeNotFoundException e = assertThrows(MazeNotFoundException.class, () -> HardCodedMazes.load("nope"));

        assertTrue(e.getMessage().contains("nope"), e.getMessage());
    }

    @Test
    void everyShippedMazeLoadsUnderItsOwnId() {
        List<String> ids = HardCodedMazes.availableIds();

        assertTrue(ids.size() >= 2);
        for (String id : ids) {
            assertEquals(id, HardCodedMazes.load(id).getId());
        }
    }

    // ---------------------------------------------------------------- helpers

    private void assertAllOnDistinctFloorCells(GameSession session) {
        Set<Position> used = new HashSet<>();
        session.getEnemies().forEach(e -> assertFloorAndNew(e.getPosition(), used));
        session.getGems().forEach(g -> assertFloorAndNew(g.getPosition(), used));
    }

    private void assertFloorAndNew(Position p, Set<Position> used) {
        assertEquals(CellType.FLOOR, maze.cellAt(p).type(), "not on plain floor: " + p);
        assertTrue(used.add(p), "two inhabitants share " + p);
    }
}