package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * An enemy that occupies a position in the maze and can be moved. It remembers the cell it
 * started on, so it can be sent back there when the hero loses a life.
 */
public class Enemy {

    private final Position start;
    private Position position;

    /**
     * Creates an enemy at the given starting position.
     *
     * @param position the initial position of the enemy; must not be {@code null}
     * @throws NullPointerException if {@code position} is {@code null}
     */
    public Enemy(Position position){
        this.position = Objects.requireNonNull(position, "position");
        this.start = position;
    }

    /**
     * Returns the cell the enemy was created on.
     *
     * @return the starting position, never {@code null}
     */
    public Position getStartPosition(){
        return start;
    }

    /**
     * Sends the enemy back to the cell it was created on.
     */
    public void returnToStart(){
        this.position = start;
    }

    /**
     * Returns the enemy's current position.
     *
     * @return the current position, never {@code null}
     */
    public Position getPosition(){
        return position;
    } 

    /**
     * Moves the enemy to the given position. No maze rules are checked here;
     * the caller must make sure the target is a legal tile.
     *
     * @param p the new position of the enemy; must not be {@code null}
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public void moveTo(Position p){
        this.position = Objects.requireNonNull(p, "p");
    }
    
}