package com.alexu.cse223.labyrinth.domain.model;

/**
 * What a cell of the maze is made of. Every cell is exactly one of these, and the type never
 * changes during a game.
 */
public enum CellType {
    /** Solid rock: nobody can enter it. A move into a wall is rejected and costs no turn. */
    WALL,
    /** Plain floor: anyone may walk on it, and gems appear only here. */
    FLOOR,
    /** Where the hero starts, and returns to after losing a life. Exactly one per maze; enemies never enter it. */
    ENTRANCE,
    /** Stepping onto an exit wins the game. At least one per maze, each reachable from the entrance. */
    EXIT,
    /** A pit: the hero who steps in loses a life and goes back to the entrance. Enemies never enter it. */
    WELL,
    /** A portal: entering one moves the hero to its partner, at no cost. They come in pairs; enemies never enter them. */
    LOOPHOLE
}
