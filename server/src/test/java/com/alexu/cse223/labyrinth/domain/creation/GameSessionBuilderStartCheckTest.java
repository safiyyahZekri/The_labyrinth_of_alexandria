package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.RandomWalkStrategy;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class GameSessionBuilderStartCheckTest {

    private static final Maze MAZE = HardCodedMazes.load(HardCodedMazes.availableIds().get(0));

    private static GameSessionBuilder builder(long seed) {
        return new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(MAZE).level("TEST", new RandomWalkStrategy()).seed(seed);
    }

    private static List<Position> starts(GameSession session) {
        return session.getEnemies().stream().map(Enemy::getPosition).toList();
    }

    @Test
    void aCheckThatAcceptsChangesNothing() {
        for (long seed = 1; seed <= 20; seed++) {
            assertEquals(starts(builder(seed).build()),
                    starts(builder(seed).startCheck((maze, enemies) -> true).build()));
        }
    }

    @Test
    void drawsAgainUntilTheCheckAccepts() {
        List<List<Position>> seen = new ArrayList<>();
        StartCheck thirdTime = (maze, enemies) -> {
            seen.add(enemies);
            return seen.size() == 3;
        };

        GameSession session = builder(7).startCheck(thirdTime).build();

        assertEquals(3, seen.size());
        assertEquals(seen.get(2), starts(session));
        assertNotEquals(seen.get(0), seen.get(2));
    }

    @Test
    void startsWithTheFirstDrawWhenNoDrawPasses() {
        List<List<Position>> seen = new ArrayList<>();
        StartCheck never = (maze, enemies) -> {
            seen.add(enemies);
            return false;
        };

        GameSession session = builder(7).startCheck(never).build();

        assertEquals(GameSessionBuilder.MAX_START_DRAWS, seen.size());
        assertEquals(seen.get(0), starts(session));
        assertEquals(starts(builder(7).build()), starts(session));
    }

    @Test
    void theSameSeedStillGivesTheSameGame() {
        for (long seed = 1; seed <= 10; seed++) {
            StartCheck picky = (maze, enemies) -> enemies.get(0).x() % 2 == 0;
            GameSession a = builder(seed).startCheck(picky).build();
            GameSession b = builder(seed).startCheck(picky).build();
            assertEquals(starts(a), starts(b));
            assertEquals(a.getGems().stream().map(g -> g.getPosition()).toList(),
                    b.getGems().stream().map(g -> g.getPosition()).toList());
        }
    }

    @Test
    void rejectsANullCheck() {
        assertThrows(NullPointerException.class, () -> builder(1).startCheck(null));
    }
}
