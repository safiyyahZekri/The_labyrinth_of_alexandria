package com.alexu.cse223.labyrinth.adapter;

import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Finds the maze files in a folder and wraps each one in the adapter for its format: a
 * {@link TextMazeAdapter} for {@code .txt} and a {@link JsonMazeAdapter} for {@code .json}.
 *
 * <p>Adding a maze therefore means dropping a file into the folder; no class has to change
 * (Open/Closed principle). The files are only listed here, not read: each adapter reads its file
 * when {@link MazeSource#load()} is called.
 */
public final class MazeDirectory {

    private MazeDirectory() {
    }

    /**
     * One {@link MazeSource} per {@code .txt} or {@code .json} file directly inside {@code dir},
     * sorted by file name (case-sensitive, so the order is the same on every computer). Other files and
     * sub-folders are ignored.
     *
     * @param dir the folder to look in; must not be {@code null}
     * @return the sources, possibly empty; empty as well if {@code dir} does not exist
     * @throws NullPointerException if {@code dir} is {@code null}
     * @throws UncheckedIOException if the folder exists but cannot be listed
     */
    public static List<MazeSource> sourcesIn(Path dir) {
        Objects.requireNonNull(dir, "dir");
        if (!Files.isDirectory(dir)) {
            return List.of();
        }
        List<Path> files;
        try (Stream<Path> listing = Files.list(dir)) {
            // Sort by the name as a String: Path's own order ignores case on Windows but not on
            // Linux, so it would differ between computers.
            files = listing.filter(Files::isRegularFile)
                    .sorted(Comparator.comparing(file -> file.getFileName().toString()))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot list the maze folder " + dir, e);
        }

        List<MazeSource> sources = new ArrayList<>();
        for (Path file : files) {
            String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
            if (name.endsWith(".txt")) {
                sources.add(new TextMazeAdapter(file));
            } else if (name.endsWith(".json")) {
                sources.add(new JsonMazeAdapter(file));
            }
        }
        return sources;
    }
}
