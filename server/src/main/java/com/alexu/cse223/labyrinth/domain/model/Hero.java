package com.alexu.cse223.labyrinth.domain.model;

/**
 * Represents the player-controlled hero in the labyrinth.
 */
public class Hero {

    /** Default starting number of lives. */
    public static final int INITIAL_LIVES = 3;

    /** Maximum number of lives the hero can hold. */
    public static final int MAX_LIVES = 5;

    private Position position;
    private int lives;
    private int gemsCollected;

    /**
     * Creates a hero at the given starting position with default lives and zero gems.
     *
     * @param startPosition initial hero coordinates
     */
    public Hero(Position startPosition) {
        this.position = startPosition;
        this.lives = INITIAL_LIVES;
        this.gemsCollected = 0;
    }

    /**
     * Where the hero stands now: the entrance at the start and after every lost life.
     *
     * @return current hero position
     */
    public Position getPosition() {
        return position;
    }

    /**
     * How many lives the hero has left: 3 at the start, never below 0 or above {@link #MAX_LIVES}.
     *
     * @return remaining lives
     */
    public int getLives() {
        return lives;
    }

    /**
     * How many gems the hero has picked up this game, including those that gave no life
     * because the hero already had {@link #MAX_LIVES} lives.
     *
     * @return total gems collected
     */
    public int getGemsCollected() {
        return gemsCollected;
    }

    /**
     * Puts the hero on a cell. It applies no rule: the engine checks the move and the effects of
     * the cell (well, loophole, gem, exit) itself.
     *
     * @param p target position
     */
    public void moveTo(Position p) {
        this.position = p;
    }

    /** Decreases lives by one, down to a minimum of zero. */
    public void loseLife() {
        if (this.lives > 0) {
            this.lives--;
        }
    }

    /** Increases lives by one, up to {@link #MAX_LIVES}. */
    public void gainLife() {
        if (this.lives < MAX_LIVES) {
            this.lives++;
        }
    }

    /** Increments the collected gem count by one. */
    public void incrementGemsCollected() {
        this.gemsCollected++;
    }

    /**
     * Tells whether the hero can still play; at 0 lives the game is lost.
     *
     * @return {@code true} if the hero still has at least one life
     */
    public boolean isAlive() {
        return this.lives > 0;
    }
}