package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class CellTest {

    @ParameterizedTest
    @EnumSource(value = CellType.class, names = "WALL", mode = EnumSource.Mode.EXCLUDE)
    void everythingExceptWallIsWalkable(CellType type) {
        assertTrue(new Cell(new Position(1, 1), type).isWalkable());
    }

    @Test
    void wallIsNotWalkable() {
        assertFalse(new Cell(new Position(1, 1), CellType.WALL).isWalkable());
    }

    @Test
    void cellKeepsItsPositionAndType() {
        Cell c = new Cell(new Position(2, 3), CellType.WELL);
        assertEquals(new Position(2, 3), c.position());
        assertEquals(CellType.WELL, c.type());
    }

    @Test
    void nullArgumentsAreRejected() {
        assertThrows(NullPointerException.class, () -> new Cell(null, CellType.FLOOR));
        assertThrows(NullPointerException.class, () -> new Cell(new Position(0, 0), null));
    }
}