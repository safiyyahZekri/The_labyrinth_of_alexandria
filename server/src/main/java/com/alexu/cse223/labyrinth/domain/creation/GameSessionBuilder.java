package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.MazeValidator;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Builder that assembles a ready-to-play {@link GameSession} from its many optional parts
 * (maze, level, seed, gem rate, maximum gems, enemy count).
 *
 * <p>The maze, the level and the {@link InhabitantFactory} are required; everything else has a
 * default (including the session id, which is a random UUID unless {@link #id(String)} is used).
 * Enemies and the initial gems are created through the factory, so this class never
 * calls {@code new Enemy(...)} or {@code new Gem(...)} itself.
 *
 * <p><b>Determinism.</b> All random choices made while building come from a
 * {@link SeededRandomSource} created from {@link #seed(long)}, so two builders configured
 * identically produce identical starting layouts. {@code Math.random()} is never used.
 *
 * <p>Typical use:
 * <pre>{@code
 * GameSession session = new GameSessionBuilder(factory)
 *         .maze(maze)
 *         .level("HARD", strategy)
 *         .seed(42L)
 *         .enemyCount(3)
 *         .build();
 * }</pre>
 *
 * <p>Instances are not thread-safe and are meant to be used once, then discarded.
 */
public class GameSessionBuilder {

    private static final double DEFAULT_GEM_RATE = 0.15;
    private static final int DEFAULT_MAX_GEMS = 3;
    private static final int DEFAULT_ENEMY_COUNT = 2;

    /**
     * How far (Manhattan distance) from the entrance enemies are placed by default. It equals the
     * MEDIUM sensing radius, so no chasing enemy can sense the hero on turn 0.
     */
    public static final int DEFAULT_SAFE_DISTANCE = 5;

    /** How many sets of enemy start cells are drawn at most before a failing {@link StartCheck} is ignored. */
    public static final int MAX_START_DRAWS = 20;

    private String id;
    private Maze maze;
    private String levelName;
    private EnemyMovementStrategy strategy;
    private final InhabitantFactory factory;
    private long seed;
    private double gemRate = DEFAULT_GEM_RATE;
    private int maxGems = DEFAULT_MAX_GEMS;
    private int enemyCount = DEFAULT_ENEMY_COUNT;
    private int safeDistance = DEFAULT_SAFE_DISTANCE;
    private Clock clock;
    private StartCheck startCheck;

    /**
     * Creates a builder that will use the given factory to create enemies and gems.
     * The factory is not checked here; a missing one is reported by {@link #build()}.
     *
     * @param factory creates the inhabitants placed in the maze; required before {@code build()}
     */
    public GameSessionBuilder(InhabitantFactory factory) {
        this.factory = factory;
    }

    /**
     * Sets the id of the session. Optional: without it a random UUID is generated. Setting it is
     * what lets a restarted game keep the id its player already knows.
     *
     * @param sessionId the id to give the session
     * @return this builder, for chaining
     * @throws IllegalArgumentException if {@code sessionId} is {@code null} or blank
     */
    public GameSessionBuilder id(String sessionId) {
        if (sessionId == null || sessionId.isBlank()) {
            throw new IllegalArgumentException("session id must not be null or blank");
        }
        this.id = sessionId;
        return this;
    }

    /**
     * Sets the maze the match is played in (required).
     *
     * @param m the maze layout; a maze is immutable, so it may be shared between sessions
     * @return this builder, for chaining
     */
    public GameSessionBuilder maze(Maze m) {
        this.maze = m;
        return this;
    }

    /**
     * Sets the difficulty level and the movement strategy its enemies use (required).
     *
     * @param name the level name shown to the player, such as {@code "EASY"}
     * @param s    the strategy that decides every enemy's next cell
     * @return this builder, for chaining
     */
    public GameSessionBuilder level(String name, EnemyMovementStrategy s) {
        this.levelName = name;
        this.strategy = s;
        return this;
    }

    /**
     * Sets the seed for all random choices made while building. The same seed with the same
     * configuration always yields the same starting layout. Defaults to {@code 0}.
     *
     * @param s the seed value
     * @return this builder, for chaining
     */
    public GameSessionBuilder seed(long s) {
        this.seed = s;
        return this;
    }

    /**
     * Gives the session a time source for its elapsed-time clock. Without it the session gets a
     * "manual" clock that never moves by itself, which is what the domain tests want; the
     * facade always passes a real clock.
     *
     * @param c the clock to measure elapsed time with; must not be {@code null}
     * @return this builder, for chaining
     * @throws NullPointerException if {@code c} is {@code null}
     */
    public GameSessionBuilder clock(Clock c) {
        this.clock = Objects.requireNonNull(c, "clock");
        return this;
    }

    /**
     * Sets the probability of each initial gem slot being filled. Each of the
     * {@link #maxGems(int) maxGems} slots is filled independently with this probability.
     * Defaults to {@code 0.15}.
     *
     * @param p the probability, between 0.0 and 1.0 inclusive
     * @return this builder, for chaining
     * @throws IllegalArgumentException if {@code p} is outside [0, 1] or is not a number
     */
    public GameSessionBuilder gemRate(double p) {
        if (Double.isNaN(p) || p < 0.0 || p > 1.0) {
            throw new IllegalArgumentException("gemRate must be between 0 and 1 but was " + p);
        }
        this.gemRate = p;
        return this;
    }

    /**
     * Sets the maximum number of gems that may be on the board when the match starts.
     * Defaults to {@code 3}.
     *
     * @param g the upper bound; 0 means the match starts with no gems
     * @return this builder, for chaining
     * @throws IllegalArgumentException if {@code g} is negative
     */
    public GameSessionBuilder maxGems(int g) {
        if (g < 0) {
            throw new IllegalArgumentException("maxGems must not be negative but was " + g);
        }
        this.maxGems = g;
        return this;
    }

    /**
     * Sets how many enemies are placed in the maze. Defaults to {@code 2}, the minimum the
     * assignment requires.
     *
     * @param n the number of enemies; 0 is allowed (useful for tests)
     * @return this builder, for chaining
     * @throws IllegalArgumentException if {@code n} is negative
     */
    public GameSessionBuilder enemyCount(int n) {
        if (n < 0) {
            throw new IllegalArgumentException("enemyCount must not be negative but was " + n);
        }
        this.enemyCount = n;
        return this;
    }

    /**
     * Sets how far from the entrance enemies are placed, so the hero is not caught right at the
     * start. Defaults to {@link #DEFAULT_SAFE_DISTANCE}.
     *
     * @param d the minimum Manhattan distance between the entrance and every enemy's start cell;
     *          0 switches the safe zone off
     * @return this builder, for chaining
     * @throws IllegalArgumentException if {@code d} is negative
     */
    public GameSessionBuilder safeDistance(int d) {
        if (d < 0) {
            throw new IllegalArgumentException("safeDistance must not be negative but was " + d);
        }
        this.safeDistance = d;
        return this;
    }

    /**
     * Adds a test that the enemies' start cells must pass. While it fails, the enemies' start
     * cells are drawn again, up to {@link #MAX_START_DRAWS} times; after that the first draw is
     * used, so a game always starts. Optional: without a check the first draw is always used.
     * The draws come from the seed, so the same seed still gives the same game.
     *
     * @param check the test, such as {@link WinnableStartCheck}; must not be {@code null}
     * @return this builder, for chaining
     * @throws NullPointerException if {@code check} is {@code null}
     */
    public GameSessionBuilder startCheck(StartCheck check) {
        this.startCheck = Objects.requireNonNull(check, "check");
        return this;
    }

    /**
     * Assembles the session: an id (random unless set with {@link #id(String)}), the hero
     * standing on the entrance, the requested number of enemies and a random handful of initial
     * gems.
     *
     * <p>Enemies and gems are only placed on plain FLOOR cells, so none starts on the entrance,
     * an exit, a well or a loophole, and no two inhabitants share a cell. Enemies are placed
     * first, then gems on the cells that remain. The result is in progress at turn 0.
     *
     * <p>Enemies only start on cells at least {@link #safeDistance(int) safeDistance} away from
     * the entrance. If a small maze has fewer such cells than enemies, the safe zone is dropped
     * and any free FLOOR cell is used, so a valid maze can always be played.
     *
     * <p>Enemies never start where they would cut the hero off from every exit: the hero cannot
     * walk past an enemy, so an enemy cell is like a wall at the start. A drawn cell that, together
     * with the enemies already placed, would block every route is skipped and another one is drawn.
     * Only if every remaining cell would block (a maze with a single route) is such a cell used,
     * so the game can still start. The same seed still gives the same placement.
     *
     * <p>If a {@link #startCheck(StartCheck) start check} is set, the start cells must also pass
     * it; otherwise they are drawn again (see {@link #startCheck(StartCheck)}).
     *
     * @return a new, playable session
     * @throws IllegalStateException if the factory, the maze, the level name or the strategy
     *                               has not been set, or if the maze has fewer free FLOOR
     *                               cells than the requested enemy count
     */
    public GameSession build() {
        requireConfigured();

        RandomSource random = new SeededRandomSource(seed);
        List<Position> freeCells = freeFloorCells();
        if (freeCells.size() < enemyCount) {
            throw new IllegalStateException("Maze '" + maze.getId() + "' has only " + freeCells.size()
                    + " free floor cells but " + enemyCount + " enemies were requested");
        }

        List<Enemy> enemies = createEnemies(freeCells, random);
        List<Gem> gems = createInitialGems(freeCells, random);
        Hero hero = new Hero(maze.getEntrance());

        String sessionId = id != null ? id : UUID.randomUUID().toString();
        return new GameSession(sessionId, maze, hero, enemies, gems, levelName, strategy, clock);
    }

    private void requireConfigured() {
        if (factory == null) {
            throw new IllegalStateException("An InhabitantFactory is required");
        }
        if (maze == null) {
            throw new IllegalStateException("A maze is required; call maze(...) before build()");
        }
        if (levelName == null || strategy == null) {
            throw new IllegalStateException("A level and strategy are required; call level(...) before build()");
        }
    }

    /** Every plain FLOOR cell in row-by-row order; the fixed order keeps seeded placement repeatable. */
    private List<Position> freeFloorCells() {
        List<Position> cells = new ArrayList<>();
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                Position p = new Position(x, y);
                if (maze.cellAt(p).type() == CellType.FLOOR) {
                    cells.add(p);
                }
            }
        }
        return cells;
    }

    private List<Enemy> createEnemies(List<Position> freeCells, RandomSource random) {
        List<Position> spawnCells = new ArrayList<>();
        for (Position p : freeCells) {
            if (p.manhattanDistance(maze.getEntrance()) >= safeDistance) {
                spawnCells.add(p);
            }
        }
        if (spawnCells.size() < enemyCount) {
            spawnCells = new ArrayList<>(freeCells); // small maze: no room for a safe zone
        }

        List<Position> starts = drawStarts(new ArrayList<>(spawnCells), random);
        if (startCheck != null && !startCheck.accepts(maze, starts)) {
            List<Position> firstDraw = starts;
            starts = null;
            for (int draw = 2; draw <= MAX_START_DRAWS && starts == null; draw++) {
                List<Position> again = drawStarts(new ArrayList<>(spawnCells), random);
                if (startCheck.accepts(maze, again)) {
                    starts = again;
                }
            }
            if (starts == null) {
                starts = firstDraw; // no draw passed: start the game anyway
            }
        }

        List<Enemy> enemies = new ArrayList<>(enemyCount);
        for (Position spot : starts) {
            freeCells.remove(spot); // so no gem is placed on an enemy
            enemies.add(factory.createEnemy(spot));
        }
        return enemies;
    }

    /** One draw of enemy start cells, skipping cells that would block every route (see build()). */
    private List<Position> drawStarts(List<Position> spawnCells, RandomSource random) {
        List<Position> starts = new ArrayList<>(enemyCount);
        Set<Position> taken = new HashSet<>();
        List<Position> blocking = new ArrayList<>(); // drawn cells that would cut off every exit
        for (int i = 0; i < enemyCount; i++) {
            Position spot = null;
            while (spot == null && !spawnCells.isEmpty()) {
                Position candidate = takeRandom(spawnCells, random);
                if (leavesAnExitReachable(taken, candidate)) {
                    spot = candidate;
                } else {
                    blocking.add(candidate);
                }
            }
            if (spot == null) {
                spot = blocking.remove(0); // every cell left would block: start the game anyway
            }
            taken.add(spot);
            starts.add(spot);
        }
        return starts;
    }

    /** True if, with enemies on the taken cells and on the candidate, the hero can still reach an exit. */
    private boolean leavesAnExitReachable(Set<Position> taken, Position candidate) {
        Set<Position> blocked = new HashSet<>(taken);
        blocked.add(candidate);
        return MazeValidator.anyExitReachableAvoiding(maze, blocked);
    }

    private List<Gem> createInitialGems(List<Position> freeCells, RandomSource random) {
        List<Gem> gems = new ArrayList<>(maxGems);
        for (int slot = 0; slot < maxGems && !freeCells.isEmpty(); slot++) {
            if (random.nextDouble() < gemRate) {
                gems.add(factory.createGem(takeRandom(freeCells, random)));
            }
        }
        return gems;
    }

    /** Removes and returns a random cell, so the same cell is never handed out twice. */
    private static Position takeRandom(List<Position> cells, RandomSource random) {
        return cells.remove(random.nextInt(cells.size()));
    }
}