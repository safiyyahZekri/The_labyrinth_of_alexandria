package com.alexu.cse223.labyrinth.repository;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory {@link GameRepository} and the only registry of live games and mazes (Singleton).
 *
 * <p>Get the one instance with {@link #getInstance()}. The instance is created lazily by the
 * holder-class idiom, which the JVM guarantees to be thread-safe without any locking. The two
 * maps are {@link ConcurrentHashMap}s, so concurrent saves, reads and deletes are safe.
 *
 * <p>The maze catalogue starts with the mazes shipped in {@link HardCodedMazes}; more can be
 * added with {@link #registerMaze(Maze)}.
 */
public final class GameRegistry implements GameRepository {

    private final Map<String, LiveGame> games = new ConcurrentHashMap<>();
    private final Map<String, Maze> mazes = new ConcurrentHashMap<>();

    private GameRegistry() {
        for (String id : HardCodedMazes.availableIds()) {
            mazes.put(id, HardCodedMazes.load(id));
        }
    }

    /** Holds the instance; it is only created when this class is first used. */
    private static final class Holder {
        private static final GameRegistry INSTANCE = new GameRegistry();
    }

    /**
     * Returns the one registry of the application.
     *
     * @return the shared instance, never {@code null}
     */
    public static GameRegistry getInstance() {
        return Holder.INSTANCE;
    }

    @Override
    public Optional<LiveGame> findById(String gameId) {
        Objects.requireNonNull(gameId, "gameId");
        return Optional.ofNullable(games.get(gameId));
    }

    @Override
    public void save(LiveGame game) {
        Objects.requireNonNull(game, "game");
        games.put(game.session().getId(), game);
    }

    @Override
    public void delete(String gameId) {
        Objects.requireNonNull(gameId, "gameId");
        games.remove(gameId);
    }

    @Override
    public List<Maze> allMazes() {
        return mazes.values().stream()
                .sorted(Comparator.comparing(Maze::getId))
                .toList();
    }

    @Override
    public Optional<Maze> findMaze(String mazeId) {
        Objects.requireNonNull(mazeId, "mazeId");
        return Optional.ofNullable(mazes.get(mazeId));
    }

    /**
     * Adds a maze to the catalogue, replacing any maze with the same id.
     *
     * @param maze the maze to add; must not be {@code null}
     * @throws NullPointerException if {@code maze} is {@code null}
     */
    public void registerMaze(Maze maze) {
        Objects.requireNonNull(maze, "maze");
        mazes.put(maze.getId(), maze);
    }

    /**
     * Loads every given source and adds its maze to the catalogue. The registry only knows the
     * {@link MazeSource} interface; the outer layer decides which adapters (text, JSON, ...) to pass.
     *
     * @param sources the maze sources to load; must not be {@code null}
     * @throws NullPointerException if {@code sources} is {@code null}
     * @throws com.alexu.cse223.labyrinth.domain.model.InvalidMazeException if a source holds an
     *         invalid maze
     * @throws java.io.UncheckedIOException if a source cannot be read
     */
    public void loadMazes(List<MazeSource> sources) {
        Objects.requireNonNull(sources, "sources");
        for (MazeSource source : sources) {
            registerMaze(source.load());
        }
    }
    
    /**
     * Number of games currently stored, finished ones included until they are deleted.
     *
     * @return the count, 0 or more
     */
    public int gameCount() {
        return games.size();
    }

    /** Removes every stored game. Meant for tests, because the singleton outlives each test. */
    public void clearGames() {
        games.clear();
    }
}