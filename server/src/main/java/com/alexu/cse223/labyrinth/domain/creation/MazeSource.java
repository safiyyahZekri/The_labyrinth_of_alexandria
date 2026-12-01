package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Maze;

/**
 * One maze in the catalogue, wherever it is stored.
 *
 * <p>This interface is a <em>port</em>: the core of the game (the repository that keeps the maze
 * catalogue) only knows this interface, while classes in the {@code adapter} package implement it
 * for each storage format, such as a text file or a JSON file. Adding a new format therefore means
 * adding one class, without changing the core (Dependency Inversion, Open/Closed).
 */
public interface MazeSource {

    /**
     * The catalogue id of the maze, used by the API to start a game on it.
     *
     * <p>Must be cheap: it must not read or parse the maze, so the catalogue can list ids
     * without loading every maze.
     *
     * @return the id, never {@code null} or blank; always the same value for the same source
     */
    String id();

    /**
     * Reads the maze and checks every maze rule (size, one entrance, at least one exit, paired
     * loopholes, every exit reachable from the entrance).
     *
     * @return a new, valid maze whose {@link Maze#getId()} equals {@link #id()}
     * @throws com.alexu.cse223.labyrinth.domain.model.InvalidMazeException if the stored maze
     *         breaks a maze rule or is not in the expected format
     * @throws java.io.UncheckedIOException if the maze cannot be read at all, for example
     *         because its file is missing
     */
    Maze load();
}
