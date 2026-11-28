package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;

public class GameSessionBuilder {
    private Maze maze;
    private String levelName;
    private EnemyMovementStrategy strategy;
    private final InhabitantFactory factory;
    private long seed;
    private double gemRate = 0.15;
    private int maxGems = 3;
    private int enemyCount = 2;

    public GameSessionBuilder(InhabitantFactory factory) {
        this.factory = factory;
    }

    public GameSessionBuilder maze(Maze m) {
        this.maze = m;
        return this;
    }

    public GameSessionBuilder level(String name, EnemyMovementStrategy s) {
        this.levelName = name;
        this.strategy = s;
        return this;
    }

    public GameSessionBuilder seed(long s) {
        this.seed = s;
        return this;
    }

    public GameSessionBuilder gemRate(double p) {
        this.gemRate = p;
        return this;
    }

    public GameSessionBuilder maxGems(int g) {
        this.maxGems = g;
        return this;
    }

    public GameSessionBuilder enemyCount(int n) {
        this.enemyCount = n;
        return this;
    }

    public GameSession build() {
        throw new UnsupportedOperationException("TODO: implement GameSessionBuilder.build()");
    }
}