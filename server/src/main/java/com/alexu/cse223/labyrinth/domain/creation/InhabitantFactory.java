package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * Factory Method interface for the things that live inside a maze: enemies and gems.
 *
 * <p>Code that needs an enemy or a gem (such as {@link GameSessionBuilder}) asks this
 * interface instead of calling {@code new Enemy(...)} or {@code new Gem(...)} itself. That way
 * a different factory (for example one that makes stronger enemies, or a test double) can be
 * plugged in without changing the caller.
 */
public interface InhabitantFactory {

    /**
     * Creates an enemy standing on the given position.
     *
     * @param p where the enemy starts; must not be {@code null}
     * @return a new enemy, never {@code null}
     * @throws NullPointerException if {@code p} is {@code null}
     */
    Enemy createEnemy(Position p);

    /**
     * Creates a gem lying on the given position.
     *
     * @param p where the gem is placed; must not be {@code null}
     * @return a new gem, never {@code null}
     * @throws NullPointerException if {@code p} is {@code null}
     */
    Gem createGem(Position p);
}