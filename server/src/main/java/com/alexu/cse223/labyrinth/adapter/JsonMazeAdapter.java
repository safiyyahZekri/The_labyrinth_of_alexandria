package com.alexu.cse223.labyrinth.adapter;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.model.InvalidMazeException;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Adapter that turns a JSON maze file into a {@link Maze}.
 *
 * <p>The file is a JSON object with a {@code "rows"} list of strings, one string per maze row,
 * using the same legend as the text format ({@code #} wall, {@code .} floor, {@code S} entrance,
 * {@code E} exit, {@code W} well, digits {@code 1}-{@code 9} for loophole pairs):
 * <pre>
 * { "rows": [ "########", "#S....E#", ... ] }
 * </pre>
 * Other fields, such as a description, are allowed and ignored.
 *
 * <p>This is the Adapter pattern: the JSON library reads the file, and the existing parser
 * {@link HardCodedMazes#fromRows} (the adaptee) builds and validates the maze, so both file formats
 * follow exactly the same maze rules.
 */
public class JsonMazeAdapter implements MazeSource {

    /** Reading JSON needs one mapper; it is thread-safe and costly to create, so it is shared. */
    private static final ObjectMapper MAPPER = JsonMapper.builder().build();

    private final Path file;
    private final String id;

    /**
     * Creates a source for one maze file. The file is not read here; it is read by
     * {@link #load()}.
     *
     * @param file the maze file; its name without the extension becomes the maze id, so
     *             {@code mazes/sunken-library.json} gives {@code "sunken-library"}
     * @throws NullPointerException     if {@code file} is {@code null}
     * @throws IllegalArgumentException if the file name gives an empty id, such as {@code ".json"}
     */
    public JsonMazeAdapter(Path file) {
        this.id = MazeFileNames.idOf(file);
        this.file = file;
    }

    /**
     * The maze id: the file name without its extension. The file itself is not read.
     *
     * @return the id, such as {@code "sunken-library"}; never {@code null} or blank
     */
    @Override
    public String id() {
        return id;
    }

    /**
     * Reads the file and builds the maze it describes. Every call reads the file again.
     *
     * @return a new, valid maze whose id is {@link #id()}
     * @throws InvalidMazeException if the file is not valid JSON, is not an object with a
     *         {@code "rows"} list of strings, or describes a maze that breaks a maze rule
     * @throws UncheckedIOException if the file cannot be read, for example because it is missing
     */
    @Override
    public Maze load() {
        JsonNode root = parse(readBytes());
        if (!root.isObject()) {
            throw new InvalidMazeException("Maze file " + file + " must contain a JSON object");
        }
        JsonNode rowsNode = root.get("rows");
        if (rowsNode == null || !rowsNode.isArray()) {
            throw new InvalidMazeException("Maze file " + file + " needs a \"rows\" list");
        }
        List<String> rows = new ArrayList<>();
        for (JsonNode row : rowsNode) {
            if (!row.isString()) {
                throw new InvalidMazeException("Maze file " + file + ": row " + rows.size()
                        + " must be a string, but was " + row);
            }
            rows.add(row.stringValue());
        }
        return HardCodedMazes.fromRows(id, rows.toArray(new String[0]));
    }

    private byte[] readBytes() {
        try {
            return Files.readAllBytes(file);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read maze file " + file, e);
        }
    }

    private JsonNode parse(byte[] content) {
        try {
            return MAPPER.readTree(content);
        } catch (JacksonException e) {
            throw new InvalidMazeException("Maze file " + file + " is not valid JSON: "
                    + e.getOriginalMessage());
        }
    }
}
