package com.alexu.cse223.labyrinth.domain.model;

public class Hero {
    public static final int INITIAL_LIVES = 3;
    public static final int MAX_LIVES = 5;

    private Position position;
    private int lives;
    private int gemsCollected;

    public Hero(Position startPosition) {
        this.position = startPosition;
        this.lives = INITIAL_LIVES;
        this.gemsCollected = 0;
    }

    public Position getPosition() {
        return position;
    }

    public int getLives() {
        return lives;
    }

    public int getGemsCollected() {
        return gemsCollected;
    }

    public void moveTo(Position p) {
        this.position = p;
    }

    public void loseLife() {
        if (this.lives > 0) {
            this.lives--;
        }
    }

    public void gainLife() {
        if (this.lives < MAX_LIVES) {
            this.lives++;
        }
    }

    public void incrementGemsCollected() {
        this.gemsCollected++;
    }

    public boolean isAlive() {
        return this.lives > 0;
    }
}