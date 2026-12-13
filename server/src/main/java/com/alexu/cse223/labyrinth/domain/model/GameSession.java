package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Holds the runtime state of a single labyrinth match.
 */
public class GameSession {
    private final String id;
    private final Maze maze;
    private final Hero hero;
    private final List<Enemy> enemies;
    private final List<Gem> gems;
    private final String levelName;
    private final EnemyMovementStrategy strategy;
    private int turnNumber;
    private GameStatus status;
    private long elapsedMillis;
    /** Source of time; {@code null} means the clock is "manual" and only {@link #addElapsedMillis} moves it. */
    private final Clock clock;
    /** Start of the current running stretch; {@code null} while the clock is stopped (paused, finished or manual). */
    private Instant runningSince;

    /**
     * Creates a new active game session with turn count at zero and elapsed time at zero.
     *
     * @param id        unique session identifier
     * @param maze      labyrinth layout for the match
     * @param hero      player hero instance
     * @param enemies   initial enemies in the session
     * @param gems      initial gems in the session
     * @param levelName configured level name
     * @param strategy  movement strategy used for enemies
     */
    public GameSession(String id, Maze maze, Hero hero, List<Enemy> enemies, List<Gem> gems,
                       String levelName, EnemyMovementStrategy strategy) {
        this(id, maze, hero, enemies, gems, levelName, strategy, null);
    }

    /**
     * Creates a session whose elapsed time follows a {@link Clock}. The clock starts running
     * immediately, stops while the game is paused or finished, and restarts on resume.
     * Passing a clock into the session (instead of reading the system time inside it) keeps the
     * domain testable: a test supplies a clock it can move by hand.
     *
     * @param id        unique session identifier
     * @param maze      labyrinth layout for the match
     * @param hero      player hero instance
     * @param enemies   initial enemies in the session; the list is copied
     * @param gems      initial gems in the session; the list is copied
     * @param levelName configured level name
     * @param strategy  movement strategy used for enemies
     * @param clock     the time source, or {@code null} for a "manual" clock that only moves
     *                  through {@link #addElapsedMillis(long)}
     */
    public GameSession(String id, Maze maze, Hero hero, List<Enemy> enemies, List<Gem> gems,
                       String levelName, EnemyMovementStrategy strategy, Clock clock) {
        this.id = id;
        this.maze = maze;
        this.hero = hero;
        this.enemies = new ArrayList<>(enemies);
        this.gems = new ArrayList<>(gems);
        this.levelName = levelName;
        this.strategy = strategy;
        this.turnNumber = 0;
        this.status = GameStatus.IN_PROGRESS;
        this.elapsedMillis = 0L;
        this.clock = clock;
        this.runningSince = clock == null ? null : clock.instant();
    }

    /**
     * The id the API uses for this game; it stays the same across restarts.
     *
     * @return session identifier
     */
    public String getId() {
        return id;
    }

    /**
     * The maze this game is played on. Mazes never change, so it may be shared with other games.
     *
     * @return session maze
     */
    public Maze getMaze() {
        return maze;
    }

    /**
     * The hero of this game: the same object for the whole session, so changes to it are live.
     *
     * @return session hero
     */
    public Hero getHero() {
        return hero;
    }

    /**
     * The enemies, in the order they were created (the order in which they move each turn).
     * The list is a read-only copy; the enemies in it are the live objects.
     *
     * @return list of enemies in the session
     */
    public List<Enemy> getEnemies() {
        return List.copyOf(enemies);
    }

    /**
     * The gems lying on the board now; picked-up gems are gone from it. A read-only copy.
     *
     * @return list of active gems in the session
     */
    public List<Gem> getGems() {
        return List.copyOf(gems);
    }

    /**
     * The level the game was started with, such as {@code "EASY"}; it chose the strategy.
     *
     * @return level name
     */
    public String getLevelName() {
        return levelName;
    }

    /**
     * How the enemies choose their next cell; fixed when the game is created from its level.
     *
     * @return enemy movement strategy
     */
    public EnemyMovementStrategy getStrategy() {
        return strategy;
    }

    /**
     * How many turns have been played: 0 at the start, one more after every accepted move.
     * Rejected moves do not count.
     *
     * @return current completed turn count
     */
    public int getTurnNumber() {
        return turnNumber;
    }

    /**
     * Whether the game is in progress, paused, won or lost.
     *
     * @return current game status
     */
    public GameStatus getStatus() {
        return status;
    }

    /**
     * Time spent actually playing, in milliseconds: the time already accumulated plus the
     * stretch that is running right now (if any). Paused time and time after the game has
     * ended are not counted, so the value stops growing on pause, win and loss and resumes
     * growing on resume. Reading it never changes the session.
     *
     * @return the active elapsed time in milliseconds, never negative
     */
    public long getElapsedMillis() {
        return elapsedMillis + runningStretchMillis();
    }

    /** Length of the running stretch; 0 when the clock is stopped. A clock that jumps backwards counts as 0. */
    private long runningStretchMillis() {
        if (runningSince == null) {
            return 0L;
        }
        return Math.max(0L, Duration.between(runningSince, clock.instant()).toMillis());
    }

    /** Folds the running stretch into the accumulated time and stops the clock. Safe to call twice. */
    private void stopClock() {
        elapsedMillis += runningStretchMillis();
        runningSince = null;
    }

    /**
     * Advances and returns the next turn number.
     *
     * @return incremented turn number
     */
    public int nextTurn() {
        turnNumber++;
        return turnNumber;
    }

    /** Marks the session as won and freezes the elapsed time at this moment. */
    public void markWon() {
        stopClock();
        status = GameStatus.WON;
    }

    /** Marks the session as lost and freezes the elapsed time at this moment. */
    public void markLost() {
        stopClock();
        status = GameStatus.LOST;
    }

    /**
     * Adds a gem to the session.
     *
     * @param gem gem to add
     */
    public void addGem(Gem gem) {
        if (gem != null) {
            gems.add(gem);
        }
    }

    /**
     * Removes a gem from the session.
     *
     * @param gem gem to remove
     */
    public void removeGem(Gem gem) {
        gems.remove(gem);
    }

    /**
     * Adds positive elapsed time by hand while the match is in progress. A session built with a
     * {@link Clock} measures time itself and does not need this; it exists for sessions with a
     * manual clock (no {@code Clock} given) and for tests.
     *
     * @param deltaMillis elapsed time to add in milliseconds; zero, negative values and calls
     *                    while paused or finished are ignored
     */
    public void addElapsedMillis(long deltaMillis) {
        if (deltaMillis > 0 && status == GameStatus.IN_PROGRESS) {
            this.elapsedMillis += deltaMillis;
        }
    }

    /**
     * Tells whether the game is over. A paused game is not over: it can be resumed.
     *
     * @return {@code true} if the game is won or lost
     */
    public boolean isFinished() {
        return status == GameStatus.WON || status == GameStatus.LOST;
    }

    /** Pauses the match if it is currently in progress and stops the elapsed-time clock. */
    public void pause() {
        if (status == GameStatus.IN_PROGRESS) {
            stopClock();
            status = GameStatus.PAUSED;
        }
    }

    /** Resumes the match if it is currently paused and restarts the elapsed-time clock. */
    public void resume() {
        if (status == GameStatus.PAUSED) {
            status = GameStatus.IN_PROGRESS;
            runningSince = clock == null ? null : clock.instant();
        }
    }
}