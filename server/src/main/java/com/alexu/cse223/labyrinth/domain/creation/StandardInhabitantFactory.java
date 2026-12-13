package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * The default {@link InhabitantFactory}: plain enemies and plain gems, placed exactly where
 * asked. It holds no state, so one instance can be shared by every game.
 */
public class StandardInhabitantFactory implements InhabitantFactory {

    /**
     * Creates the factory. It holds no state, so one instance can serve every game.
     */
    public StandardInhabitantFactory() {
        // nothing to set up
    }

    /** {@inheritDoc} */
    @Override
    public Enemy createEnemy(Position p) {
        return new Enemy(p);
    }

    /** {@inheritDoc} */
    @Override
    public Gem createGem(Position p) {
        return new Gem(p);
    }
}