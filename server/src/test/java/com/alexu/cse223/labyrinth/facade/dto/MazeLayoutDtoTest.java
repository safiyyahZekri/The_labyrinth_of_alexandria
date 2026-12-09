package com.alexu.cse223.labyrinth.facade.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

class MazeLayoutDtoTest {

    private final Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);

    @Test
    void copiesTheIdAndTheSizeOfTheMaze() {
        MazeLayoutDto layout = MazeLayoutDto.from(maze);

        assertEquals(maze.getId(), layout.id());
        assertEquals(maze.getWidth(), layout.width());
        assertEquals(maze.getHeight(), layout.height());
    }

    @Test
    void hasOneRowPerMazeRowAndOneCellPerMazeColumn() {
        MazeLayoutDto layout = MazeLayoutDto.from(maze);

        assertEquals(maze.getHeight(), layout.cells().size());
        for (List<CellType> row : layout.cells()) {
            assertEquals(maze.getWidth(), row.size());
        }
    }

    @Test
    void everyCellHasTheTypeOfTheMazeCellAtTheSamePosition() {
        MazeLayoutDto layout = MazeLayoutDto.from(maze);

        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                assertEquals(maze.cellAt(new Position(x, y)).type(), layout.cells().get(y).get(x),
                        "cell (" + x + ", " + y + ")");
            }
        }
    }

    @Test
    void rowsAreIndexedByYAndColumnsByX() {
        MazeLayoutDto layout = MazeLayoutDto.from(maze);
        Position entrance = maze.getEntrance();
        Position exit = maze.getExits().get(0);

        assertEquals(CellType.ENTRANCE, layout.cells().get(entrance.y()).get(entrance.x()));
        assertEquals(CellType.EXIT, layout.cells().get(exit.y()).get(exit.x()));
    }

    @Test
    void theCellListsCannotBeModified() {
        MazeLayoutDto layout = MazeLayoutDto.from(maze);

        assertThrows(UnsupportedOperationException.class, () -> layout.cells().add(List.of()));
        assertThrows(UnsupportedOperationException.class, () -> layout.cells().get(0).set(0, CellType.FLOOR));
    }

    @Test
    void laterChangesToTheListGivenToTheConstructorDoNotShowThrough() {
        List<CellType> row = new ArrayList<>(List.of(CellType.WALL, CellType.FLOOR));
        List<List<CellType>> rows = new ArrayList<>(List.of(row));

        MazeLayoutDto layout = new MazeLayoutDto("m", 2, 1, rows);
        row.set(0, CellType.WELL);
        rows.clear();

        assertEquals(List.of(List.of(CellType.WALL, CellType.FLOOR)), layout.cells());
    }

    @Test
    void rejectsAMissingIdOrCellsOrMaze() {
        assertThrows(NullPointerException.class, () -> new MazeLayoutDto(null, 1, 1, List.of()));
        assertThrows(NullPointerException.class, () -> new MazeLayoutDto("m", 1, 1, null));
        assertThrows(NullPointerException.class, () -> MazeLayoutDto.from(null));
    }
}
