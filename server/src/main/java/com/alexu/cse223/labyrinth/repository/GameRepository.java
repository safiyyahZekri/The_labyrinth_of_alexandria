package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.util.List;
import java.util.Optional;

/**
 * Where live games and the maze catalogue are kept. The facade depends on this interface only,
 * so tests can mock it and a database-backed version could replace the in-memory one later.
 */
public interface GameRepository {

    /**
     * Finds a running game.
     *
     * @param gameId the game id; must not be {@code null}
     * @return the game, or empty if there is none with that id
     */
    Optional<LiveGame> findById(String gameId);

    /**
     * Stores a game under its session id, replacing any earlier game with the same id.
     *
     * @param game the game to store; must not be {@code null}
     */
    void save(LiveGame game);

    /**
     * Removes a game. Deleting an unknown id does nothing.
     *
     * @param gameId the game id; must not be {@code null}
     */
    void delete(String gameId);

    /**
     * Lists every maze in the catalogue.
     *
     * @return an unmodifiable list sorted by maze id; empty if the catalogue is empty
     */
    List<Maze> allMazes();

    /**
     * Finds a maze of the catalogue by id.
     *
     * @param mazeId the maze id; must not be {@code null}
     * @return the maze, or empty if the id is unknown
     */
    Optional<Maze> findMaze(String mazeId);
}