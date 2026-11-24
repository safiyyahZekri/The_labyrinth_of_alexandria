package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PositionAndDirectionTest {

    @ParameterizedTest
    @CsvSource({"UP,0,-1", "DOWN,0,1", "LEFT,-1,0", "RIGHT,1,0"})
    void directionOffsets(Direction d, int dx, int dy) {
        assertEquals(dx, d.dx());
        assertEquals(dy, d.dy());
    }

    @Test
    void upMeansSmallerYBecauseRowsGrowDownwards() {
        assertEquals(new Position(3, 4), new Position(3, 5).move(Direction.UP));
        assertEquals(new Position(3, 6), new Position(3, 5).move(Direction.DOWN));
        assertEquals(new Position(2, 5), new Position(3, 5).move(Direction.LEFT));
        assertEquals(new Position(4, 5), new Position(3, 5).move(Direction.RIGHT));
    }

    @Test
    void moveDoesNotCheckBoundsAndDoesNotMutate() {
        Position origin = new Position(0, 0);
        assertEquals(new Position(-1, 0), origin.move(Direction.LEFT));
        assertEquals(new Position(0, 0), origin);
    }

    @Test
    void moveRejectsNullDirection() {
        assertThrows(NullPointerException.class, () -> new Position(1, 1).move(null));
    }

    @Test
    void manhattanDistanceIsSymmetricAndZeroOnlyForSamePosition() {
        Position a = new Position(1, 1);
        Position b = new Position(4, 5);
        assertEquals(7, a.manhattanDistance(b));
        assertEquals(7, b.manhattanDistance(a));
        assertEquals(0, a.manhattanDistance(a));
        assertNotEquals(0, a.manhattanDistance(b));
        assertThrows(NullPointerException.class, () -> a.manhattanDistance(null));
    }

    @Test
    void positionsWithSameCoordinatesAreEqual() {
        assertEquals(new Position(2, 3), new Position(2, 3));
        assertEquals(new Position(2, 3).hashCode(), new Position(2, 3).hashCode());
    }
}