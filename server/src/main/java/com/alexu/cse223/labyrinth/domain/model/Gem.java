package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * A collectible gem placed at a fixed position in the maze.
 */
public class Gem {
    
    private final Position position;

    /**
     * Creates a gem at the given position.
     *
     * @param position the maze position of the gem; must not be {@code null}
     * @throws NullPointerException if {@code position} is {@code null}
     */
    public Gem(Position position){
        this.position = Objects.requireNonNull(position, "position");
    }

    /**
     * Returns the position of this gem.
     *
     * @return the gem's position, never {@code null}
     */
    public Position getPosition() {
        return position;
    }

}