package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Tests for the search with blocked cells (where enemies stand) in {@link MazeValidator}. */
class MazeValidatorBlockedTest {

    private static final String WALLS = "##########";

    /** Two routes from S to E that share no cell: along the top, or down the left side. */
    private static final Maze RING = HardCodedMazes.fromRows("ring",
            WALLS,
            "#S.......#",
            "#.######.#",
            "#.######.#",
            "#.######.#",
            "#.######.#",
            "#.......E#",
            WALLS);

    /** One corridor, plus a loophole pair that jumps past its middle. */
    private static final Maze CORRIDOR_WITH_LOOPHOLE = HardCodedMazes.fromRows("jump",
            WALLS,
            "#S1....1E#",
            WALLS, WALLS, WALLS, WALLS, WALLS, WALLS);

    @Test
    void withNothingBlockedItFindsTheSameCellsAsTheOrdinarySearch() {
        assertEquals(MazeValidator.reachableFromEntrance(RING), MazeValidator.reachableFromEntrance(RING, Set.of()));
        assertTrue(MazeValidator.anyExitReachableAvoiding(RING, Set.of()));
    }

    @Test
    void blockingOneRouteOfARingLeavesTheOther() {
        assertTrue(MazeValidator.anyExitReachableAvoiding(RING, Set.of(new Position(5, 1))));
        assertTrue(MazeValidator.anyExitReachableAvoiding(RING, Set.of(new Position(1, 4))));
    }

    @Test
    void blockingBothRoutesCutsTheHeroOff() {
        assertFalse(MazeValidator.anyExitReachableAvoiding(RING, Set.of(new Position(5, 1), new Position(1, 4))));
    }

    @Test
    void blockedCellsAreNeverReached() {
        Position enemy = new Position(5, 1);
        Set<Position> reached = MazeValidator.reachableFromEntrance(RING, Set.of(enemy));

        assertFalse(reached.contains(enemy));
        assertTrue(reached.contains(new Position(6, 1)), "reached the long way round");
    }

    @Test
    void aLoopholeCarriesTheHeroPastABlockedCell() {
        assertTrue(MazeValidator.anyExitReachableAvoiding(CORRIDOR_WITH_LOOPHOLE, Set.of(new Position(4, 1))));
    }

    @Test
    void theEntranceIsAlwaysTheStartEvenIfListed() {
        Set<Position> reached = MazeValidator.reachableFromEntrance(RING, Set.of(RING.getEntrance()));

        assertTrue(reached.contains(RING.getEntrance()));
        assertTrue(reached.contains(new Position(2, 1)));
    }

    @Test
    void rejectsNullBlockedCells() {
        assertThrows(NullPointerException.class, () -> MazeValidator.reachableFromEntrance(RING, null));
        assertThrows(NullPointerException.class, () -> MazeValidator.anyExitReachableAvoiding(RING, null));
    }
}
