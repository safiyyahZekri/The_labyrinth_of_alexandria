package com.alexu.cse223.labyrinth.adapter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class MazeDirectoryTest {

    @TempDir
    Path dir;

    @Test
    void picksTheAdapterByExtensionAndSortsByName() throws IOException {
        Files.writeString(dir.resolve("b-maze.json"), "{}");
        Files.writeString(dir.resolve("a-maze.txt"), "");
        Files.writeString(dir.resolve("C-MAZE.TXT"), "");

        List<MazeSource> sources = MazeDirectory.sourcesIn(dir);

        assertEquals(List.of("C-MAZE", "a-maze", "b-maze"), sources.stream().map(MazeSource::id).toList());
        assertInstanceOf(TextMazeAdapter.class, sources.get(0));
        assertInstanceOf(TextMazeAdapter.class, sources.get(1));
        assertInstanceOf(JsonMazeAdapter.class, sources.get(2));
    }

    @Test
    void ignoresOtherFilesAndSubFolders() throws IOException {
        Files.writeString(dir.resolve("notes.md"), "not a maze");
        Files.createDirectory(dir.resolve("old.txt"));

        assertTrue(MazeDirectory.sourcesIn(dir).isEmpty());
    }

    @Test
    void aMissingFolderGivesNoSources() {
        assertTrue(MazeDirectory.sourcesIn(dir.resolve("does-not-exist")).isEmpty());
    }

    @Test
    void findsTheShippedMazeFiles() {
        // Maven runs the tests from the server/ folder, like the server itself.
        List<String> ids = MazeDirectory.sourcesIn(Path.of("mazes")).stream().map(MazeSource::id).toList();

        assertTrue(ids.containsAll(List.of("catacomb-3", "sunken-library")), "found " + ids);
    }

    @Test
    void rejectsNull() {
        assertThrows(NullPointerException.class, () -> MazeDirectory.sourcesIn(null));
    }
}
