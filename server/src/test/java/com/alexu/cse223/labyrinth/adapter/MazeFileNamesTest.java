package com.alexu.cse223.labyrinth.adapter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.file.Path;
import org.junit.jupiter.api.Test;

class MazeFileNamesTest {

    @Test
    void removesTheExtension() {
        assertEquals("catacomb-3", MazeFileNames.idOf(Path.of("mazes", "catacomb-3.txt")));
    }

    @Test
    void removesOnlyTheLastExtension() {
        assertEquals("catacomb-3.backup", MazeFileNames.idOf(Path.of("catacomb-3.backup.json")));
    }

    @Test
    void keepsANameWithoutExtension() {
        assertEquals("catacomb-3", MazeFileNames.idOf(Path.of("mazes", "catacomb-3")));
    }

    @Test
    void rejectsAPathWithoutAFileName() {
        Path root = Path.of("mazes").toAbsolutePath().getRoot();

        assertThrows(IllegalArgumentException.class, () -> MazeFileNames.idOf(root));
    }

    @Test
    void rejectsANameThatIsOnlyAnExtension() {
        assertThrows(IllegalArgumentException.class, () -> MazeFileNames.idOf(Path.of(".json")));
    }

    @Test
    void rejectsNull() {
        assertThrows(NullPointerException.class, () -> MazeFileNames.idOf(null));
    }
}
