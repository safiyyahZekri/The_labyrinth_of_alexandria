package com.alexu.cse223.labyrinth.adapter;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.InvalidMazeException;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class TextMazeAdapterTest {

    /** A small valid maze: the two '1' cells are a loophole pair, (6, 6) is the exit. */
    private static final String VALID_MAZE = String.join("\n",
            "########",
            "#S..1..#",
            "#.####.#",
            "#.#..#.#",
            "#.#1.#.#",
            "#.####.#",
            "#.....E#",
            "########") + "\n";

    /** JUnit creates a fresh, empty folder for every test and deletes it afterwards. */
    @TempDir
    Path folder;

    private Path write(String fileName, String content) throws IOException {
        Path file = folder.resolve(fileName);
        Files.writeString(file, content, StandardCharsets.UTF_8);
        return file;
    }

    // ---- id() ----------------------------------------------------------------------------

    @Test
    void idIsTheFileNameWithoutExtension() {
        TextMazeAdapter source = new TextMazeAdapter(Path.of("mazes", "catacomb-3.txt"));

        assertEquals("catacomb-3", source.id());
    }

    @Test
    void idDoesNotReadTheFile() {
        TextMazeAdapter source = new TextMazeAdapter(folder.resolve("does-not-exist.txt"));

        assertEquals("does-not-exist", assertDoesNotThrow(source::id));
    }

    @Test
    void constructorRejectsNullFile() {
        assertThrows(NullPointerException.class, () -> new TextMazeAdapter(null));
    }

    @Test
    void constructorRejectsFileNameWithoutAnId() {
        assertThrows(IllegalArgumentException.class, () -> new TextMazeAdapter(Path.of(".txt")));
    }

    // ---- load(): valid files ---------------------------------------------------------------

    @Test
    void loadBuildsTheMazeDescribedByTheFile() throws IOException {
        Maze maze = new TextMazeAdapter(write("tiny.txt", VALID_MAZE)).load();

        assertEquals(8, maze.getWidth());
        assertEquals(8, maze.getHeight());
        assertEquals(new Position(1, 1), maze.getEntrance());
        assertEquals(List.of(new Position(6, 6)), maze.getExits());
        assertEquals(CellType.WALL, maze.cellAt(new Position(0, 0)).type());
        assertEquals(CellType.FLOOR, maze.cellAt(new Position(2, 1)).type());
        assertEquals(new Position(3, 4), maze.partnerOf(new Position(4, 1)));
    }

    @Test
    void loadedMazeHasTheSameIdAsTheSource() throws IOException {
        TextMazeAdapter source = new TextMazeAdapter(write("tiny.txt", VALID_MAZE));

        assertEquals(source.id(), source.load().getId());
    }

    @Test
    void loadAcceptsWindowsLineEndings() throws IOException {
        Path file = write("windows.txt", VALID_MAZE.replace("\n", "\r\n"));

        assertEquals(8, new TextMazeAdapter(file).load().getWidth());
    }

    @Test
    void loadIgnoresEmptyLinesAtTheEnd() throws IOException {
        Path file = write("trailing.txt", VALID_MAZE + "\n\n");

        assertEquals(8, new TextMazeAdapter(file).load().getHeight());
    }

    @Test
    void loadIgnoresTheByteOrderMarkSomeWindowsEditorsAdd() throws IOException {
        Path file = write("bom.txt", "﻿" + VALID_MAZE);

        assertEquals(CellType.WALL, new TextMazeAdapter(file).load().cellAt(new Position(0, 0)).type());
    }

    @Test
    void shippedCatacomb3FileIsAValidMaze() {
        // Tests run from the server folder, the same folder the game server runs from.
        Maze maze = new TextMazeAdapter(Path.of("mazes", "catacomb-3.txt")).load();

        assertEquals("catacomb-3", maze.getId());
        assertEquals(14, maze.getWidth());
        assertEquals(11, maze.getHeight());
    }

    // ---- load(): invalid files are rejected -----------------------------------------------

    @Test
    void rejectsUnknownCharacter() throws IOException {
        Path file = write("bad-char.txt", VALID_MAZE.replace("#S..", "#S.X"));

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void rejectsRowsOfDifferentLengths() throws IOException {
        Path file = write("ragged.txt", VALID_MAZE.replace("#.####.#\n#.#..", "#.####.##\n#.#.."));

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void rejectsMazeWithoutExit() throws IOException {
        Path file = write("no-exit.txt", VALID_MAZE.replace('E', '.'));

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void rejectsLoopholeWithoutPartner() throws IOException {
        Path file = write("lonely-loophole.txt", VALID_MAZE.replace("#.#1.", "#.#.."));

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void rejectsExitThatCanOnlyBeReachedThroughAWell() throws IOException {
        Path file = write("unreachable.txt", String.join("\n",
                "########",
                "#S.....#",
                "#.####.#",
                "#.#..#.#",
                "#.#..#.#",
                "#.####W#",
                "#.....W#",
                "######E#"));

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void rejectsEmptyFile() throws IOException {
        Path file = write("empty.txt", "");

        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter(file).load());
    }

    @Test
    void missingFileIsReportedAsUncheckedIOException() {
        TextMazeAdapter source = new TextMazeAdapter(folder.resolve("missing.txt"));

        assertThrows(UncheckedIOException.class, source::load);
    }
}
