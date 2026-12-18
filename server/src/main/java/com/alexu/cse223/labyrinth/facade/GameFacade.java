package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.facade.dto.MazeLayoutDto;
import com.alexu.cse223.labyrinth.domain.creation.CachingStartCheck;
import com.alexu.cse223.labyrinth.domain.creation.StartCheck;
import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.creation.WinnableStartCheck;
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
import com.alexu.cse223.labyrinth.domain.model.PathDifficulty;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalLong;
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
 * turn at a time. The player name and seed of a game live in its {@link LiveGame}, so a restart
 * can replay the game identically. The only state the facade keeps is a speed-up for HARD games:
 * the answers of the winnable-start check, and per maze a pool of seeds whose start has already
 * been checked ({@link #prepareHardSeeds(int)}). A HARD game started without a seed takes one from
 * that pool, so it starts at once instead of waiting for the check.
 *
 * <p>Missing or blank request values are rejected with {@link IllegalArgumentException} before
 * any lookup happens.
 */
public class GameFacade {

    /** Makes the engine's random stream differ from the builder's while both stay seed-determined. */
    private static final long ENGINE_SEED_SALT = 0x9E3779B97F4A7C15L;

    private final GameRepository repository;
    private final StrategyRegistry strategies;
    private final InhabitantFactory factory;
    private final Clock clock;
    /** One remembering start check per HARD strategy, shared by every game and the warm-up. */
    private final Map<EnemyMovementStrategy, CachingStartCheck> startChecks = new ConcurrentHashMap<>();
    private final HardSeedPool hardSeeds = new HardSeedPool();

    /**
     * Creates a facade over its collaborators, which are injected so tests can mock them.
     *
     * @param repository where live games and the maze catalogue are kept
     * @param strategies maps a level name to its enemy movement strategy
     * @param factory    creates the enemies and gems placed in new games
     */
    public GameFacade(GameRepository repository, StrategyRegistry strategies, InhabitantFactory factory) {
        this(repository, strategies, factory, Clock.systemUTC());
    }

    /**
     * Same as the three-argument constructor, but with the clock that measures each game's
     * elapsed time. Production uses the system clock; tests pass a clock they can move by hand,
     * so no test ever has to sleep.
     *
     * @param repository where live games and the maze catalogue are kept
     * @param strategies maps a level name to its enemy movement strategy
     * @param factory    creates the enemies and gems placed in new games
     * @param clock      the time source for the elapsed-time clock of every game; not null
     * @throws NullPointerException if {@code clock} is {@code null}
     */
    public GameFacade(GameRepository repository, StrategyRegistry strategies, InhabitantFactory factory,
                      Clock clock) {
        this.repository = repository;
        this.strategies = strategies;
        this.factory = factory;
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    /**
     * Lists the mazes a game can be started on, from the easiest path to the hardest
     * ({@link PathDifficulty}); mazes with the same score are in id order.
     *
     * @return one summary (id, width, height, path difficulty) per maze in the catalogue; empty
     *         if there are none
     */
    public List<MazeSummaryDto> listMazes() {
        return repository.allMazes().stream()
                .map(m -> new MazeSummaryDto(m.getId(), m.getWidth(), m.getHeight(), PathDifficulty.of(m).score()))
                .sorted(Comparator.comparingInt(MazeSummaryDto::pathDifficulty).thenComparing(MazeSummaryDto::id))
                .toList();
    }

    /**
     * Returns the layout of one maze so a client can draw the board. Only the terrain is
     * included; the hero, enemies and gems are part of a game's state.
     *
     * @param mazeId the id of a maze from {@link #listMazes()}
     * @return the layout of that maze
     * @throws IllegalArgumentException if {@code mazeId} is {@code null} or blank
     * @throws MazeNotFoundException    if {@code mazeId} is not in the catalogue
     */
    public MazeLayoutDto getMazeLayout(String mazeId) {
        requireText(mazeId, "mazeId");
        Maze maze = repository.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        return MazeLayoutDto.from(maze);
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
     * @throws IllegalArgumentException if {@code playerName}, {@code mazeId} or {@code level} is
     *                                  {@code null} or blank, or {@code level} is not a known level
     * @throws MazeNotFoundException    if {@code mazeId} is not in the catalogue
     */
    public GameStateDto startGame(String playerName, String mazeId, String level, Long seed) {
        requireText(playerName, "playerName");
        requireText(mazeId, "mazeId");
        requireText(level, "level");
        Maze maze = repository.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        EnemyMovementStrategy strategy = strategyFor(level);

        long actualSeed = seed != null ? seed : seedFor(maze, level);
        LiveGame live = assemble(null, maze, level, strategy, actualSeed, playerName);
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
        LiveGame live = requireGame(gameId);
        synchronized (live) {
            return toState(live, List.of());
        }
    }

    /**
     * Plays one turn: the hero moves, the engine applies the rules, and the HUD is updated by
     * the events of the turn.
     *
     * @param gameId the id of the game
     * @param d      the direction to move the hero
     * @return the state after the turn, with the events the turn produced
     * @throws IllegalArgumentException if {@code d} is {@code null} (the request named no direction)
     * @throws GameNotFoundException if there is no such game
     * @throws IllegalMoveException  if the target cell is a wall or outside the maze
     * @throws GameFinishedException if the game is already won, lost or paused
     */
    public GameStateDto move(String gameId, Direction d) {
        if (d == null){
            throw new IllegalArgumentException("direction must not be null");
        }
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

            long seed = old.seed() != null ? old.seed() : newSeed();
            EnemyMovementStrategy strategy = strategyFor(session.getLevelName());
            LiveGame fresh = assemble(session.getId(), session.getMaze(), session.getLevelName(), strategy, seed, old.playerName());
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
     * Deletes a game for good: it is removed from the repository, so every later request for
     * this id answers that there is no such game.
     *
     * @param gameId the id of the game
     * @throws GameNotFoundException if there is no such game
     */
    public void deleteGame(String gameId) {
        requireGame(gameId);
        repository.delete(gameId);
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

    /**
     * Sets up HARD games in advance, so players do not wait for the winnable-start check: for
     * every maze in the catalogue that has fewer than {@code seedsPerMaze} prepared seeds, sets up
     * HARD games with new seeds until it has that many. Each one runs the check (slow) and
     * remembers the answer; a later game with that seed, or its restart, then starts at once.
     *
     * <p>Meant to run on a background thread while the server is already answering requests.
     * Calling it with 1, 2, 3, ... prepares the mazes in turns, so every maze soon has a seed. A
     * seed whose start the check rejects (the builder found no winnable draw) is not kept. Stops
     * early, keeping what it has, if the thread is interrupted.
     *
     * @param seedsPerMaze how many prepared seeds every maze should have
     * @return how many seeds were added; 0 if there is no HARD level
     */
    public int prepareHardSeeds(int seedsPerMaze) {
        int added = 0;
        for (Maze maze : repository.allMazes()) {
            added += prepareHardSeeds(maze, seedsPerMaze);
        }
        return added;
    }

    /**
     * Like {@link #prepareHardSeeds(int)}, for one maze. Different mazes may be prepared on
     * different threads at the same time.
     *
     * @param mazeId       the id of a maze from {@link #listMazes()}
     * @param seedsPerMaze how many prepared seeds the maze should have
     * @return how many seeds were added; 0 if there is no HARD level
     * @throws MazeNotFoundException if {@code mazeId} is not in the catalogue
     */
    public int prepareHardSeeds(String mazeId, int seedsPerMaze) {
        Maze maze = repository.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        return prepareHardSeeds(maze, seedsPerMaze);
    }

    private int prepareHardSeeds(Maze maze, int seedsPerMaze) {
        EnemyMovementStrategy hard = strategies.get(StrategyRegistry.HARD);
        if (hard == null) {
            return 0;
        }
        CachingStartCheck check = startCheckFor(hard);
        int added = 0;
        while (hardSeeds.size(maze) < seedsPerMaze) {
            if (Thread.currentThread().isInterrupted()) {
                return added;
            }
            long seed = newSeed();
            int[] draws = {0};
            StartCheck counting = (m, starts) -> {
                draws[0]++;
                return check.accepts(m, starts);
            };
            GameSession session = newSession(null, maze, StrategyRegistry.HARD, hard, seed, counting);
            if (check.accepts(maze, enemyStarts(session))) { // remembered: answers at once
                hardSeeds.add(maze, new HardSeedFile.PreparedSeed(seed, draws[0]));
                added++;
            }
        }
        return added;
    }

    /**
     * Takes in seeds prepared before the server started (read from {@link HardSeedFile}), without
     * running the slow check again: for each seed the builder's draws are replayed, and the check's
     * answers are remembered as the file says (the {@code draw}-th draw passed, the ones before it
     * did not). So a game with such a seed starts at once.
     *
     * <p>The entry is ignored if its maze is not in the catalogue or the maze's layout changed since
     * the seeds were prepared (the fingerprints differ). A seed whose draw the builder cannot reach
     * is skipped.
     *
     * @param entry the prepared seeds of one maze
     * @return how many seeds were taken in; 0 if the entry was ignored or there is no HARD level
     */
    public int useHardSeeds(HardSeedFile.Entry entry) {
        EnemyMovementStrategy hard = strategies.get(StrategyRegistry.HARD);
        Maze maze = repository.findMaze(entry.mazeId()).orElse(null);
        if (hard == null || maze == null || !HardSeedFile.fingerprint(maze).equals(entry.fingerprint())) {
            return 0;
        }
        CachingStartCheck check = startCheckFor(hard);
        int used = 0;
        for (HardSeedFile.PreparedSeed prepared : entry.seeds()) {
            List<List<Position>> drawn = new ArrayList<>();
            StartCheck asTheFileSays = (m, starts) -> {
                drawn.add(List.copyOf(starts));
                return drawn.size() == prepared.draw();
            };
            newSession(null, maze, StrategyRegistry.HARD, hard, prepared.seed(), asTheFileSays);
            if (drawn.size() != prepared.draw()) {
                continue; // the builder never got to that draw: not a seed of this maze
            }
            for (int i = 0; i < drawn.size(); i++) {
                check.remember(maze, drawn.get(i), i == drawn.size() - 1);
            }
            hardSeeds.add(maze, prepared);
            used++;
        }
        return used;
    }

    /**
     * The prepared HARD seeds of every maze, ready to be written to a {@link HardSeedFile}.
     *
     * @return one entry per maze that has prepared seeds, in catalogue order
     */
    public List<HardSeedFile.Entry> hardSeedEntries() {
        List<HardSeedFile.Entry> entries = new ArrayList<>();
        for (Maze maze : repository.allMazes()) {
            List<HardSeedFile.PreparedSeed> seeds = hardSeeds.seedsFor(maze);
            if (!seeds.isEmpty()) {
                entries.add(new HardSeedFile.Entry(maze.getId(), HardSeedFile.fingerprint(maze), seeds));
            }
        }
        return entries;
    }

    /**
     * The prepared HARD seeds of a maze, for tests and logging.
     *
     * @param mazeId the id of a maze from {@link #listMazes()}
     * @return the seeds, in the order they were prepared; empty if there are none yet
     * @throws MazeNotFoundException if {@code mazeId} is not in the catalogue
     */
    public List<Long> preparedHardSeeds(String mazeId) {
        Maze maze = repository.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        return hardSeeds.seedsFor(maze).stream().map(HardSeedFile.PreparedSeed::seed).toList();
    }

    /** A seed for a game that did not ask for one: a prepared one for HARD when there is one. */
    private long seedFor(Maze maze, String level) {
        if (StrategyRegistry.HARD.equals(level)) {
            OptionalLong prepared = hardSeeds.pick(maze);
            if (prepared.isPresent()) {
                return prepared.getAsLong();
            }
        }
        return newSeed();
    }

    private CachingStartCheck startCheckFor(EnemyMovementStrategy strategy) {
        return startChecks.computeIfAbsent(strategy, s -> new CachingStartCheck(new WinnableStartCheck(s)));
    }

    private static List<Position> enemyStarts(GameSession session) {
        return session.getEnemies().stream().map(Enemy::getPosition).toList();
    }

    /**
     * Builds a session. The warm-up and real games both come through here, so the same seed
     * always draws the same enemies and the remembered check answers apply.
     */
    private GameSession newSession(String id, Maze maze, String level, EnemyMovementStrategy strategy, long seed) {
        return newSession(id, maze, level, strategy, seed, startCheckFor(strategy));
    }

    /** Builds a session; {@code hardCheck} is the start check used if the level is HARD. */
    private GameSession newSession(String id, Maze maze, String level, EnemyMovementStrategy strategy, long seed,
                                   StartCheck hardCheck) {
        GameSessionBuilder builder = new GameSessionBuilder(factory)
                .maze(maze)
                .level(level, strategy)
                .seed(seed)
                .clock(clock);
        if (id != null) {
            builder.id(id);
        }
        if (StrategyRegistry.HARD.equals(level)) {
            // HARD enemies chase as fast as the hero moves, so only start where a perfect player can win
            builder.startCheck(hardCheck);
        }
        return builder.build();
    }

    /** Builds a session and wires its engine, event publisher, HUD projector and event log. */
    private LiveGame assemble(String id, Maze maze, String level, EnemyMovementStrategy strategy, long seed , String playerName) {
        GameSession session = newSession(id, maze, level, strategy, seed);

        HudProjector hud = new HudProjector(session.getHero().getLives(),
                session.getHero().getPosition(), level, maze.getExits());
        EventLog log = new EventLog();
        EventPublisher publisher = new EventPublisher();
        publisher.subscribe(hud);
        publisher.subscribe(log);

        GameEngine engine = new GameEngine(session, new SeededRandomSource(seed ^ ENGINE_SEED_SALT), publisher, factory);
        return new LiveGame(session, engine, hud, log, playerName, seed);
    }

    private GameStateDto toState(LiveGame live, List<GameEvent> events) {
        GameSession s = live.session();
        return new GameStateDto(
                s.getId(),
                s.getMaze().getId(),
                live.playerName(),
                s.getLevelName(),
                s.getStatus(),
                s.getTurnNumber(),
                s.getHero().getPosition(),
                s.getHero().getLives(),
                s.getHero().getGemsCollected(),
                s.getElapsedMillis(),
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