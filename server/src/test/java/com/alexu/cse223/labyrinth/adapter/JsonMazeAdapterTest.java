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

class JsonMazeAdapterTest {

    /** The same small maze as in TextMazeAdapterTest, written as JSON. */
    private static final String VALID_MAZE = """
            {
              "rows": [
                "########",
                "#S..1..#",
                "#.####.#",
                "#.#..#.#",
                "#.#1.#.#",
                "#.####.#",
                "#.....E#",
                "########"
              ]
            }
            """;

    @TempDir
    Path folder;

    private Path write(String fileName, String content) throws IOException {
        Path file = folder.resolve(fileName);
        Files.writeString(file, content, StandardCharsets.UTF_8);
        return file;
    }

    private void assertRejected(String json) throws IOException {
        Path file = write("broken.json", json);
        assertThrows(InvalidMazeException.class, () -> new JsonMazeAdapter(file).load());
    }

    // ---- id() ----------------------------------------------------------------------------

    @Test
    void idIsTheFileNameWithoutExtension() {
        assertEquals("sunken-library", new JsonMazeAdapter(Path.of("mazes", "sunken-library.json")).id());
    }

    @Test
    void idDoesNotReadTheFile() {
        JsonMazeAdapter source = new JsonMazeAdapter(folder.resolve("does-not-exist.json"));

        assertEquals("does-not-exist", assertDoesNotThrow(source::id));
    }

    @Test
    void constructorRejectsNullFile() {
        assertThrows(NullPointerException.class, () -> new JsonMazeAdapter(null));
    }

    @Test
    void constructorRejectsFileNameWithoutAnId() {
        assertThrows(IllegalArgumentException.class, () -> new JsonMazeAdapter(Path.of(".json")));
    }

    // ---- load(): valid files ---------------------------------------------------------------

    @Test
    void loadBuildsTheMazeDescribedByTheFile() throws IOException {
        Maze maze = new JsonMazeAdapter(write("tiny.json", VALID_MAZE)).load();

        assertEquals(8, maze.getWidth());
        assertEquals(8, maze.getHeight());
        assertEquals(new Position(1, 1), maze.getEntrance());
        assertEquals(List.of(new Position(6, 6)), maze.getExits());
        assertEquals(CellType.WALL, maze.cellAt(new Position(0, 0)).type());
        assertEquals(new Position(3, 4), maze.partnerOf(new Position(4, 1)));
    }

    @Test
    void loadedMazeHasTheSameIdAsTheSource() throws IOException {
        JsonMazeAdapter source = new JsonMazeAdapter(write("tiny.json", VALID_MAZE));

        assertEquals(source.id(), source.load().getId());
    }

    @Test
    void loadIgnoresOtherFields() throws IOException {
        Path file = write("described.json", VALID_MAZE.replace("{", "{ \"description\": \"a tiny test maze\","));

        assertEquals(8, new JsonMazeAdapter(file).load().getWidth());
    }

    @Test
    void loadIgnoresTheByteOrderMarkSomeWindowsEditorsAdd() throws IOException {
        Path file = write("bom.json", "﻿" + VALID_MAZE);

        assertEquals(8, new JsonMazeAdapter(file).load().getWidth());
    }

    @Test
    void shippedSunkenLibraryFileIsAValidMaze() {
        Maze maze = new JsonMazeAdapter(Path.of("mazes", "sunken-library.json")).load();

        assertEquals("sunken-library", maze.getId());
        assertEquals(16, maze.getWidth());
        assertEquals(13, maze.getHeight());
    }

    // ---- load(): invalid files are rejected -----------------------------------------------

    @Test
    void rejectsTextThatIsNotJson() throws IOException {
        assertRejected("{ \"rows\": [ \"########\", ");
    }

    @Test
    void rejectsEmptyFile() throws IOException {
        assertRejected("");
    }

    @Test
    void rejectsJsonThatIsNotAnObject() throws IOException {
        assertRejected("[ \"########\" ]");
    }

    @Test
    void rejectsMissingRows() throws IOException {
        assertRejected("{ \"row\": [] }");
    }

    @Test
    void rejectsRowsThatAreNotAList() throws IOException {
        assertRejected("{ \"rows\": \"########\" }");
    }

    @Test
    void rejectsARowThatIsNotText() throws IOException {
        assertRejected(VALID_MAZE.replace("\"#.####.#\",\n    \"#.#..", "12345678,\n    \"#.#.."));
    }

    @Test
    void rejectsMazeThatBreaksAMazeRule() throws IOException {
        assertRejected(VALID_MAZE.replace('E', '.'));
    }

    @Test
    void missingFileIsReportedAsUncheckedIOException() {
        JsonMazeAdapter source = new JsonMazeAdapter(folder.resolve("missing.json"));

        assertThrows(UncheckedIOException.class, source::load);
    }
}
