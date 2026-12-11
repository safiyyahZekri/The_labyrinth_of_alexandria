package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;

/**
 * A test that a drawn set of enemy start cells must pass before a game starts with them.
 * {@link GameSessionBuilder} draws the start cells again while the test fails.
 */
@FunctionalInterface
public interface StartCheck {

    /**
     * Tells whether a game may start with enemies on these cells and the hero on the entrance.
     *
     * @param maze        the maze; never {@code null}
     * @param enemyStarts the enemies' start cells, in the order the enemies were created
     * @return {@code true} if the start is acceptable
     */
    boolean accepts(Maze maze, List<Position> enemyStarts);
}
