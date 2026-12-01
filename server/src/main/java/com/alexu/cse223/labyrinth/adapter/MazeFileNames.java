package com.alexu.cse223.labyrinth.adapter;

import java.nio.file.Path;
import java.util.Objects;

/**
 * Turns a maze file name into a maze id. Shared by the file adapters so that every format uses
 * the same rule.
 */
final class MazeFileNames {

    private MazeFileNames() {
    }

    /**
     * The file name without its extension: {@code mazes/catacomb-3.txt} gives
     * {@code "catacomb-3"}. The file is not read.
     *
     * @param file the maze file; must not be {@code null}
     * @return the id, never blank
     * @throws NullPointerException     if {@code file} is {@code null}
     * @throws IllegalArgumentException if the name gives an empty id, such as {@code ".txt"}
     */
    static String idOf(Path file) {
        Objects.requireNonNull(file, "file");
        Path name = file.getFileName();
        if (name == null) {
            throw new IllegalArgumentException("Path " + file + " has no file name");
        }
        String fileName = name.toString();
        int dot = fileName.lastIndexOf('.');
        String id = dot < 0 ? fileName : fileName.substring(0, dot);
        if (id.isBlank()) {
            throw new IllegalArgumentException("File name " + file + " does not contain a maze id");
        }
        return id;
    }
}
