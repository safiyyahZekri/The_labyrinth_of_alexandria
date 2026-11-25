package com.alexu.cse223.labyrinth.domain.events;

/**
 * The reason the hero lost a life, carried by a {@link LifeLost} event.
 *
 * <p>The HUD can use it to show different feedback for each cause.
 */
public enum LifeLossCause {

    /** The hero stepped into a well; after losing the life the hero is sent back to the entrance. */
    WELL,

    /** The hero and an enemy ended up on the same cell. */
    ENEMY
}
