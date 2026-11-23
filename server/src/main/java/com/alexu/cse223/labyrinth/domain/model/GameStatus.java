package com.alexu.cse223.labyrinth.domain.model;

/**
 * Lifecycle states of a {@link GameSession}.
 */
public enum GameStatus {
    /** Match is actively running and accepting turns. */
    IN_PROGRESS,

    /** Match is temporarily paused. */
    PAUSED,

    /** Match ended in a victory by reaching an exit. */
    WON,

    /** Match ended in defeat when hero lives reach zero. */
    LOST
}