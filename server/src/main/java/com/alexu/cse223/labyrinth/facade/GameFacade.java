package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.IllegalMoveException;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The single entry point into the domain (Facade pattern). The REST controllers talk only to
 * this class; it hides the maze catalogue, the session builder, the engine, the strategies, the
 * event publisher and the HUD projector behind a handful of use-case methods.
 *
 * <p>Every method that takes a game id throws {@link GameNotFoundException} when no such game
 * exists. Rule violations raised by the engine ({@link IllegalMoveException},
 * {@link GameFinishedException}) are not caught here; they reach the API layer unchanged, where
 * they are mapped to HTTP status codes.
 *
 * <p>Calls that change a game are synchronized on that game, because a game engine handles one
 * turn at a time.
 *
 * <p>The facade also remembers the player name and the seed of each game it started, because
 * neither is part of {@link LiveGame}. They are needed to answer with the player's name and to
 * replay a restarted game with the same seed.
 */
public class GameFacade {

    /** Makes the engine's random stream differ from the builder's while both stay seed-determined. */
    private static final long ENGINE_SEED_SALT = 0x9E3779B97F4A7C15L;

    private final GameRepository repository;
    private final StrategyRegistry strategies;
    private final InhabitantFactory factory;
    private final Map<String, GameInfo> infoByGameId = new ConcurrentHashMap<>();

    /** What a started game needs remembered besides its {@link LiveGame}. */
    private record GameInfo(String playerName, long seed) { }

    /**
     * Creates a facade over its collaborators, which are injected so tests can mock them.
     *
     * @param repository where live games and the maze catalogue are kept
     * @param strategies maps a level name to its enemy movement strategy
     * @param factory    creates the enemies and gems placed in new games
     */
    public GameFacade(GameRepository repository, StrategyRegistry strategies, InhabitantFactory factory) {
        this.repository = repository;
        this.strategies = strategies;
        this.factory = factory;
    }

    /**
     * Lists the mazes a game can be started on.
     *
     * @return one summary (id, width, height) per maze in the catalogue; empty if there are none
     */
    public List<MazeSummaryDto> listMazes() {
        return repository.allMazes().stream()
                .map(m -> new MazeSummaryDto(m.getId(), m.getWidth(), m.getHeight()))
                .toList();
    }

    /**
     * Starts a new game and stores it. The hero begins on the entrance at turn 0.
     *
     * @param playerName the player's name; not {@code null} or blank
     * @param mazeId     the id of a maze from {@link #listMazes()}
     * @param level      the level name, such as {@code "EASY"}; must be registered in the
     *                   strategy registry
     * @param seed       the seed that makes the game replay identically, or {@code null} to
     *                   have one chosen
     * @return the initial state, including the new game id
     * @throws IllegalArgumentException if {@code playerName} is {@code null} or blank, or
     *                                  {@code level} is {@code null} or not a known level
     * @throws MazeNotFoundException    if {@code mazeId} is not in the catalogue
     */
    public GameStateDto startGame(String playerName, String mazeId, String level, Long seed) {
        requireText(playerName, "playerName");
        requireText(level, "level");
        Maze maze = repository.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        EnemyMovementStrategy strategy = strategyFor(level);

        long actualSeed = seed != null ? seed : newSeed();
        LiveGame live = assemble(null, maze, level, strategy, actualSeed);
        infoByGameId.put(live.session().getId(), new GameInfo(playerName, actualSeed));
        repository.save(live);
        return toState(live, List.of());
    }

    /**
     * Returns the current state of a game without changing it.
     *
     * @param gameId the id of the game
     * @return the state; its event list is empty because no turn was played
     * @throws GameNotFoundException if there is no such game
     */
    public GameStateDto getGame(String gameId) {
        return toState(requireGame(gameId), List.of());
    }

    /**
     * Plays one turn: the hero moves, the engine applies the rules, and the HUD is updated by
     * the events of the turn.
     *
     * @param gameId the id of the game
     * @param d      the direction to move the hero
     * @return the state after the turn, with the events the turn produced
     * @throws GameNotFoundException if there is no such game
     * @throws IllegalMoveException  if the target cell is a wall or outside the maze
     * @throws GameFinishedException if the game is already won, lost or paused
     */
    public GameStateDto move(String gameId, Direction d) {
        Objects.requireNonNull(d, "d");
        LiveGame live = requireGame(gameId);
        synchronized (live) {
            List<GameEvent> events = live.engine().playTurn(d);
            repository.save(live);
            return toState(live, events);
        }
    }

    /**
     * Returns what the HUD shows for a game: lives, position, turn, compass bearing to the
     * nearest exit, gems collected and level. The values come from the events the HUD projector
     * has received, not from the domain.
     *
     * @param gameId the id of the game
     * @return the HUD values
     * @throws GameNotFoundException if there is no such game
     */
    public HudDto getHud(String gameId) {
        HudProjector hud = requireGame(gameId).hud();
        return new HudDto(hud.getLives(), hud.getPosition(), hud.getTurn(),
                hud.bearingToNearestExit(), hud.getGemsCollected(), hud.getLevel());
    }

    /**
     * Restarts a game: the same id, maze, level and seed, but a brand-new session at turn 0
     * with full lives. The old session is replaced.
     *
     * @param gameId the id of the game
     * @return the fresh initial state
     * @throws GameNotFoundException if there is no such game
     */
    public GameStateDto restart(String gameId) {
        LiveGame old = requireGame(gameId);
        synchronized (old) {
            GameSession session = old.session();
            String id = session.getId();
            GameInfo info = infoByGameId.getOrDefault(id, new GameInfo(null, newSeed()));

            EnemyMovementStrategy strategy = strategyFor(session.getLevelName());
            LiveGame fresh = assemble(id, session.getMaze(), session.getLevelName(), strategy, info.seed());
            infoByGameId.put(id, info);
            repository.save(fresh);
            return toState(fresh, List.of());
        }
    }

    /**
     * Pauses a game. While paused it accepts no moves. Pausing a game that is not running has
     * no effect.
     *
     * @param gameId the id of the game
     * @return the state after the call
     * @throws GameNotFoundException if there is no such game
     */
    public GameStateDto pause(String gameId) {
        LiveGame live = requireGame(gameId);
        synchronized (live) {
            live.session().pause();
            repository.save(live);
            return toState(live, List.of());
        }
    }

    /**
     * Resumes a paused game. Resuming a game that is not paused has no effect.
     *
     * @param gameId the id of the game
     * @return the state after the call
     * @throws GameNotFoundException if there is no such game
     */
    public GameStateDto resume(String gameId) {
        LiveGame live = requireGame(gameId);
        synchronized (live) {
            live.session().resume();
            repository.save(live);
            return toState(live, List.of());
        }
    }

    /**
     * Deletes a game for good.
     *
     * @param gameId the id of the game
     * @throws GameNotFoundException if there is no such game
     */
    public void deleteGame(String gameId) {
        requireGame(gameId);
        repository.delete(gameId);
        infoByGameId.remove(gameId);
    }

    private LiveGame requireGame(String gameId) {
        return repository.findById(gameId)
                .orElseThrow(() -> new GameNotFoundException("No game with id '" + gameId + "'"));
    }

    private EnemyMovementStrategy strategyFor(String level) {
        EnemyMovementStrategy strategy = strategies.get(level);
        if (strategy == null) {
            throw new IllegalArgumentException(
                    "Unknown level '" + level + "'; available levels: " + strategies.levels());
        }
        return strategy;
    }

    /** Builds a session and wires its engine, event publisher, HUD projector and event log. */
    private LiveGame assemble(String id, Maze maze, String level, EnemyMovementStrategy strategy, long seed) {
        GameSessionBuilder builder = new GameSessionBuilder(factory)
                .maze(maze)
                .level(level, strategy)
                .seed(seed);
        if (id != null) {
            builder.id(id);
        }
        GameSession session = builder.build();

        HudProjector hud = new HudProjector(session.getHero().getLives(),
                session.getHero().getPosition(), level, maze.getExits());
        EventLog log = new EventLog();
        EventPublisher publisher = new EventPublisher();
        publisher.subscribe(hud);
        publisher.subscribe(log);

        GameEngine engine = new GameEngine(session, new SeededRandomSource(seed ^ ENGINE_SEED_SALT), publisher);
        return new LiveGame(session, engine, hud, log);
    }

    private GameStateDto toState(LiveGame live, List<GameEvent> events) {
        GameSession s = live.session();
        GameInfo info = infoByGameId.get(s.getId());
        return new GameStateDto(
                s.getId(),
                info != null ? info.playerName() : null,
                s.getLevelName(),
                s.getStatus(),
                s.getTurnNumber(),
                s.getHero().getPosition(),
                s.getHero().getLives(),
                s.getEnemies().stream().map(Enemy::getPosition).toList(),
                s.getGems().stream().map(Gem::getPosition).toList(),
                List.copyOf(events));
    }

    /** Seeds for games that did not ask for one; the seed is stored so the game can still replay. */
    private static long newSeed() {
        return System.nanoTime();
    }

    private static void requireText(String value, String name) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(name + " must not be null or blank");
        }
    }
}