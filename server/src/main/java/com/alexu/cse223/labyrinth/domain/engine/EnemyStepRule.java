package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.Objects;
import java.util.Set;

/**
 * The rule that decides where an enemy ends up after its strategy proposed a step. The engine
 * uses it every turn, and {@code WinnableStartCheck} uses it to play turns in advance, so both
 * always agree on how enemies move.
 */
public final class EnemyStepRule {

    private EnemyStepRule() {
    }

    /**
     * Returns the cell the enemy moves to. The proposed step is taken only if it is at most one
     * cell away, the enemy may enter it ({@link Maze#isEnterableByEnemy(Position, Position)}) and
     * no other enemy stands there; otherwise the enemy stays where it is. The strategies already
     * follow this rule, so the check only guards against a strategy that proposes something
     * illegal.
     *
     * @param current          where the enemy stands; must not be {@code null}
     * @param proposed         the strategy's proposal; {@code null} means "stay"
     * @param hero             where the hero stands now; must not be {@code null}
     * @param maze             the maze; must not be {@code null}
     * @param occupiedByOthers the cells of the other enemies (already moved ones at their new
     *                         cells); must not be {@code null}
     * @return the enemy's cell after the step, either {@code proposed} or {@code current}
     * @throws NullPointerException if a required argument is {@code null}
     */
    public static Position resolve(Position current, Position proposed, Position hero, Maze maze,
                                   Set<Position> occupiedByOthers) {
        Objects.requireNonNull(current, "current");
        Objects.requireNonNull(hero, "hero");
        Objects.requireNonNull(maze, "maze");
        Objects.requireNonNull(occupiedByOthers, "occupiedByOthers");
        if (proposed != null
                && current.manhattanDistance(proposed) <= 1
                && maze.isEnterableByEnemy(proposed, hero)
                && !occupiedByOthers.contains(proposed)) {
            return proposed;
        }
        return current;
    }
}
