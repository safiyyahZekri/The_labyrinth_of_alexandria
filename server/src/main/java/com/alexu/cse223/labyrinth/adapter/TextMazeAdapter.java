package com.alexu.cse223.labyrinth.adapter;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Adapter that turns a plain-text maze file into a {@link Maze}.
 *
 * <p>The file holds one maze row per line, using the legend of {@link HardCodedMazes}:
 * {@code #} wall, {@code .} floor, {@code S} entrance, {@code E} exit, {@code W} well, and the
 * digits {@code 1}-{@code 9} for loopholes (each digit exactly twice). Windows or Unix line endings
 * are both accepted, and empty lines at the end of the file are ignored.
 *
 * <p>This is the Adapter pattern: the existing parser {@link HardCodedMazes#fromRows} is the
 * adaptee, and this class makes it available through the {@link MazeSource} interface that the
 * maze catalogue expects.
 */
public class TextMazeAdapter implements MazeSource {

    private static final String BYTE_ORDER_MARK = "﻿";

    private final Path file;

    /**
     * Creates a source for one maze file. The file is not read here; it is read by
     * {@link #load()}.
     *
     * @param file the maze file; its name without the extension becomes the maze id, so
     *             {@code mazes/catacomb-3.txt} gives {@code "catacomb-3"}
     * @throws NullPointerException     if {@code file} is {@code null}
     * @throws IllegalArgumentException if the file name gives an empty id, such as {@code ".txt"}
     */
    public TextMazeAdapter(Path file) {
        this.file = Objects.requireNonNull(file, "file");
        if (id().isBlank()) {
            throw new IllegalArgumentException("File name " + file + " does not contain a maze id");
        }
    }

    /**
     * The maze id: the file name without its extension. The file itself is not read.
     *
     * @return the id, such as {@code "catacomb-3"}; never {@code null} or blank
     */
    @Override
    public String id() {
        String name = file.getFileName().toString();
        int dot = name.lastIndexOf('.');
        return dot < 0 ? name : name.substring(0, dot);
    }

    /**
     * Reads the file and builds the maze it describes. Every call reads the file again.
     *
     * @return a new, valid maze whose id is {@link #id()}
     * @throws com.alexu.cse223.labyrinth.domain.model.InvalidMazeException if the file is empty,
     *         contains an unknown character, has rows of different lengths, or describes a maze
     *         that breaks a maze rule (size, entrance, exits, loopholes, reachability)
     * @throws UncheckedIOException if the file cannot be read, for example because it is missing
     */
    @Override
    public Maze load() {
        List<String> rows = new ArrayList<>(readLines());
        if (!rows.isEmpty() && rows.get(0).startsWith(BYTE_ORDER_MARK)) {
            rows.set(0, rows.get(0).substring(BYTE_ORDER_MARK.length()));
        }
        while (!rows.isEmpty() && rows.get(rows.size() - 1).isEmpty()) {
            rows.remove(rows.size() - 1);
        }
        return HardCodedMazes.fromRows(id(), rows.toArray(new String[0]));
    }

    private List<String> readLines() {
        try {
            return Files.readAllLines(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read maze file " + file, e);
        }
    }
}
