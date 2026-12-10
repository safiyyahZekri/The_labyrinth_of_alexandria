package com.alexu.cse223.labyrinth;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.WinnableStartCheck;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.ShortestPathChaseStrategy;
import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** Every shipped maze, set up for HARD the way the game sets it up, starts winnable. */
class ShippedMazesHardTest {

    @ParameterizedTest(name = "{0}")
    @MethodSource("com.alexu.cse223.labyrinth.ShippedMazesTest#shippedMazes")
    void hardGamesStartWinnable(Maze maze) {
        ShortestPathChaseStrategy hard = new ShortestPathChaseStrategy();
        WinnableStartCheck check = new WinnableStartCheck(hard);
        for (long seed = 1; seed <= 5; seed++) {
            GameSession session = new GameSessionBuilder(new StandardInhabitantFactory())
                    .maze(maze).level("HARD", hard).seed(seed).startCheck(check).build();
            List<Position> starts = session.getEnemies().stream().map(Enemy::getPosition).toList();
            assertTrue(check.accepts(maze, starts), maze.getId() + " seed " + seed + " enemies " + starts);
        }
    }
}
