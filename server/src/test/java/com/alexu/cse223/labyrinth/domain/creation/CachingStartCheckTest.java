package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class CachingStartCheckTest {

    private final List<List<Position>> asked = new ArrayList<>();
    /** Accepts a start only if its first enemy is in column 5; records every question. */
    private final StartCheck inner = (maze, starts) -> {
        asked.add(starts);
        return starts.get(0).x() == 5;
    };
    private final CachingStartCheck check = new CachingStartCheck(inner);
    private final Maze maze = HardCodedMazes.load(HardCodedMazes.CATACOMB_1);

    @Test
    void theSameStartIsAskedOnlyOnce() {
        List<Position> starts = List.of(new Position(5, 3), new Position(9, 1));

        assertTrue(check.accepts(maze, starts));
        assertTrue(check.accepts(maze, new ArrayList<>(starts)));

        assertEquals(1, asked.size());
    }

    @Test
    void rejectionsAreRememberedToo() {
        List<Position> starts = List.of(new Position(9, 1), new Position(5, 3));

        assertFalse(check.accepts(maze, starts));
        assertFalse(check.accepts(maze, starts));

        assertEquals(1, asked.size());
    }

    @Test
    void anotherStartOrAnotherMazeIsAskedAgain() {
        List<Position> starts = List.of(new Position(5, 3), new Position(9, 1));
        check.accepts(maze, starts);

        check.accepts(maze, List.of(new Position(9, 1), new Position(5, 3)));   // order matters
        check.accepts(HardCodedMazes.load(HardCodedMazes.CATACOMB_1), starts);  // a new maze object

        assertEquals(3, asked.size());
    }

    @Test
    void knowsTellsWhetherAnAnswerIsRemembered() {
        List<Position> starts = List.of(new Position(5, 3), new Position(9, 1));
        assertFalse(check.knows(maze, starts));

        check.accepts(maze, starts);

        assertTrue(check.knows(maze, starts));
    }
}
