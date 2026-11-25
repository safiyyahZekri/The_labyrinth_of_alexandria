package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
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
    }

    /** @return session identifier */
    public String getId() {
        return id;
    }

    /** @return session maze */
    public Maze getMaze() {
        return maze;
    }

    /** @return session hero */
    public Hero getHero() {
        return hero;
    }

    /** @return list of enemies in the session */
    public List<Enemy> getEnemies() {
        return List.copyOf(enemies);
    }

    /** @return list of active gems in the session */
    public List<Gem> getGems() {
        return List.copyOf(gems);
    }

    /** @return level name */
    public String getLevelName() {
        return levelName;
    }

    /** @return enemy movement strategy */
    public EnemyMovementStrategy getStrategy() {
        return strategy;
    }

    /** @return current completed turn count */
    public int getTurnNumber() {
        return turnNumber;
    }

    /** @return current game status */
    public GameStatus getStatus() {
        return status;
    }

    /** @return accumulated active elapsed time in milliseconds */
    public long getElapsedMillis() {
        return elapsedMillis;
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

    /** Marks the session as won. */
    public void markWon() {
        status = GameStatus.WON;
    }

    /** Marks the session as lost. */
    public void markLost() {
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
     * Adds positive elapsed time while the match is in progress.
     *
     * @param deltaMillis elapsed time to add in milliseconds
     */
    public void addElapsedMillis(long deltaMillis) {
        if (deltaMillis > 0 && status == GameStatus.IN_PROGRESS) {
            this.elapsedMillis += deltaMillis;
        }
    }

    /** @return {@code true} if the game is won or lost */
    public boolean isFinished() {
        return status == GameStatus.WON || status == GameStatus.LOST;
    }

    /** Pauses the match if it is currently in progress. */
    public void pause() {
        if (status == GameStatus.IN_PROGRESS) {
            status = GameStatus.PAUSED;
        }
    }

    /** Resumes the match if it is currently paused. */
    public void resume() {
        if (status == GameStatus.PAUSED) {
            status = GameStatus.IN_PROGRESS;
        }
    }
}