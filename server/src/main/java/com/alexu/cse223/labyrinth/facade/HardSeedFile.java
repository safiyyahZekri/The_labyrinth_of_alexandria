package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;

/**
 * The file of HARD seeds prepared before the server is deployed ({@code hard-seeds.txt}), so the
 * server does not have to search for them when it starts. Each line holds one maze:
 *
 * <pre>
 * maze-id fingerprint seed:draw seed:draw ...
 * </pre>
 *
 * <p>The fingerprint is taken from the maze's layout, so the seeds of a maze file that was edited
 * after the file was written are not used. {@code draw} is which of the builder's draws of enemy
 * start cells passed the winnable-start check (1 = the first). Lines starting with {@code #} are
 * comments. Written by {@link PrepareHardSeeds}.
 */
public final class HardSeedFile {

    /**
     * A seed whose HARD start was checked and found winnable.
     *
     * @param seed the game seed
     * @param draw which draw of enemy start cells passed the check, from 1 to
     *             {@link com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder#MAX_START_DRAWS}
     */
    public record PreparedSeed(long seed, int draw) {
        /**
         * @throws IllegalArgumentException if {@code draw} is less than 1
         */
        public PreparedSeed {
            if (draw < 1) {
                throw new IllegalArgumentException("draw must be at least 1: " + draw);
            }
        }
    }

    /**
     * The prepared seeds of one maze.
     *
     * @param mazeId      the maze's id
     * @param fingerprint the maze's {@link #fingerprint(Maze) fingerprint} when the seeds were prepared
     * @param seeds       the seeds
     */
    public record Entry(String mazeId, String fingerprint, List<PreparedSeed> seeds) {
        /** Copies the seeds. */
        public Entry {
            Objects.requireNonNull(mazeId, "mazeId");
            Objects.requireNonNull(fingerprint, "fingerprint");
            seeds = List.copyOf(seeds);
        }
    }

    private HardSeedFile() {
    }

    /**
     * Reads the file.
     *
     * @param file the file
     * @return its entries; empty if the file does not exist
     * @throws UncheckedIOException     if the file cannot be read
     * @throws IllegalArgumentException if a line is malformed
     */
    public static List<Entry> read(Path file) {
        if (!Files.isRegularFile(file)) {
            return List.of();
        }
        try {
            return parse(Files.readAllLines(file, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * Parses the lines of the file.
     *
     * @param lines the lines
     * @return their entries
     * @throws IllegalArgumentException if a line is malformed
     */
    public static List<Entry> parse(List<String> lines) {
        List<Entry> entries = new ArrayList<>();
        for (String line : lines) {
            String text = line.strip();
            if (text.isEmpty() || text.startsWith("#")) {
                continue;
            }
            String[] parts = text.split("\\s+");
            if (parts.length < 2) {
                throw new IllegalArgumentException("Expected 'maze-id fingerprint seed:draw ...': " + line);
            }
            List<PreparedSeed> seeds = new ArrayList<>();
            for (int i = 2; i < parts.length; i++) {
                String[] pair = parts[i].split(":");
                try {
                    if (pair.length != 2) {
                        throw new NumberFormatException();
                    }
                    seeds.add(new PreparedSeed(Long.parseLong(pair[0]), Integer.parseInt(pair[1])));
                } catch (NumberFormatException e) {
                    throw new IllegalArgumentException("Expected seed:draw, got '" + parts[i] + "' in: " + line, e);
                }
            }
            entries.add(new Entry(parts[0], parts[1], seeds));
        }
        return entries;
    }

    /**
     * Writes the file, replacing it.
     *
     * @param file    the file
     * @param entries the entries, one line each
     * @throws UncheckedIOException if the file cannot be written
     */
    public static void write(Path file, List<Entry> entries) {
        List<String> lines = new ArrayList<>();
        lines.add("# HARD seeds prepared before deployment, so the server need not search for them.");
        lines.add("# Regenerate after changing a maze or the HARD rules (see docs/DESIGN.md, decision 12).");
        lines.add("# maze-id fingerprint seed:draw ...");
        for (Entry entry : entries) {
            StringBuilder line = new StringBuilder(entry.mazeId()).append(' ').append(entry.fingerprint());
            for (PreparedSeed s : entry.seeds()) {
                line.append(' ').append(s.seed()).append(':').append(s.draw());
            }
            lines.add(line.toString());
        }
        try {
            Files.write(file, lines, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * A short hash of the maze's layout: its size, every cell's type and the loophole pairs. Two
     * mazes with the same layout have the same fingerprint, whatever file they came from.
     *
     * @param maze the maze
     * @return 16 hex digits
     */
    public static String fingerprint(Maze maze) {
        StringBuilder text = new StringBuilder();
        text.append(maze.getWidth()).append('x').append(maze.getHeight()).append('\n');
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                Position p = new Position(x, y);
                CellType type = maze.cellAt(p).type();
                text.append(type.name()).append(',');
                if (type == CellType.LOOPHOLE) {
                    Position partner = maze.partnerOf(p);
                    text.append(partner.x()).append(':').append(partner.y()).append(',');
                }
            }
            text.append('\n');
        }
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash, 0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available", e);
        }
    }
}
