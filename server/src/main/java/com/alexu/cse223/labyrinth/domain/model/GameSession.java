package com.alexu.cse223.labyrinth.domain.model;

import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.ArrayList;
import java.util.List;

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

    public String getId() {
        return id;
    }

    public Maze getMaze() {
        return maze;
    }

    public Hero getHero() {
        return hero;
    }

    public List<Enemy> getEnemies() {
        return enemies;
    }

    public List<Gem> getGems() {
        return gems;
    }

    public String getLevelName() {
        return levelName;
    }

    public EnemyMovementStrategy getStrategy() {
        return strategy;
    }

    public int getTurnNumber() {
        return turnNumber;
    }

    public GameStatus getStatus() {
        return status;
    }

    public long getElapsedMillis() {
        return elapsedMillis;
    }

    public void setTurnNumber(int turnNumber) {
        this.turnNumber = turnNumber;
    }

    public void setStatus(GameStatus status) {
        this.status = status;
    }

    public void addElapsedMillis(long deltaMillis) {
        if (deltaMillis > 0 && !isFinished()) {
            this.elapsedMillis += deltaMillis;
        }
    }

    public boolean isFinished() {
        return status == GameStatus.WON || status == GameStatus.LOST;
    }

    public void pause() {
        if (status == GameStatus.IN_PROGRESS) {
            status = GameStatus.PAUSED;
        }
    }

    public void resume() {
        if (status == GameStatus.PAUSED) {
            status = GameStatus.IN_PROGRESS;
        }
    }
}