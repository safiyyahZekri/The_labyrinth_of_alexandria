package com.alexu.cse223.labyrinth.domain.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.ShortestPathChaseStrategy;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * After the hero loses a life, every enemy goes back to its starting cell. Without that, enemies
 * wait next to the entrance (they may not step onto it, and the hero must move every turn), and
 * the hero loses every remaining life one turn after another.
 */
class GameEngineEnemiesGoHomeTest {

    private static final EnemyMovementStrategy STAY_STILL = (enemy, hero, maze, random) -> enemy.getPosition();

    /** A wide hall with a well two steps right of the entrance. */
    private static final Maze HALL = HardCodedMazes.fromRows("hall",
            "##########",
            "#S.W....E#",
            "#........#",
            "#........#",
            "#........#",
            "#........#",
            "#........#",
            "##########");

    /** The sunken-library rows: an entrance with only two ways out, (2,1) and (1,2). */
    private static final Maze LIBRARY = HardCodedMazes.fromRows("library",
            "################",
            "#S.....#.......#",
            "#.####.#.#####.#",
            "#.#..#...#...#.#",
            "#.#..#####.#.#.#",
            "#.#........#...#",
            "#.###W######.###",
            "#...#.#2.....#W#",
            "###.#.#.####.#.#",
            "#2..#...#......#",
            "#.#######.####.#",
            "#.............E#",
            "################");

    private record Game(GameSession session, GameEngine engine, List<Enemy> enemies) {}

    private static Game game(Maze maze, EnemyMovementStrategy strategy, Position... enemyStarts) {
        List<Enemy> enemies = new ArrayList<>();
        for (Position p : enemyStarts) {
            enemies.add(new Enemy(p));
        }
        GameSession session = new GameSession("g", maze, new Hero(maze.getEntrance()), enemies,
                new ArrayList<>(), "TEST", strategy);
        GameEngine engine = new GameEngine(session, new SeededRandomSource(1), new EventPublisher(),
                new StandardInhabitantFactory());
        return new Game(session, engine, enemies);
    }

    @Test
    void anEnemyThatCatchesTheHeroGoesBackToItsStart() {
        Game g = game(HALL, STAY_STILL, new Position(6, 4), new Position(7, 5));
        g.enemies().get(0).moveTo(new Position(2, 1)); // waiting next to the entrance

        List<GameEvent> events = g.engine().playTurn(Direction.RIGHT); // the hero walks into it

        assertTrue(events.stream().anyMatch(e -> e instanceof LifeLost));
        assertEquals(HALL.getEntrance(), g.session().getHero().getPosition());
        assertEquals(new Position(6, 4), g.enemies().get(0).getPosition());
        assertEquals(new Position(7, 5), g.enemies().get(1).getPosition());
    }

    @Test
    void enemiesAlsoGoHomeWhenTheHeroFallsIntoAWell() {
        Game g = game(HALL, STAY_STILL, new Position(6, 4));
        g.enemies().get(0).moveTo(new Position(1, 2));

        g.engine().playTurn(Direction.RIGHT); // (2,1)
        g.engine().playTurn(Direction.RIGHT); // the well at (3,1)

        assertEquals(Hero.INITIAL_LIVES - 1, g.session().getHero().getLives());
        assertEquals(new Position(6, 4), g.enemies().get(0).getPosition());
    }

    @Test
    void enemiesStayWhereTheyAreWhileNoLifeIsLost() {
        Game g = game(HALL, STAY_STILL, new Position(6, 4));
        g.enemies().get(0).moveTo(new Position(5, 5));

        g.engine().playTurn(Direction.DOWN);

        assertEquals(new Position(5, 5), g.enemies().get(0).getPosition());
    }

    @Test
    void twoHardChasersCampingAtTheEntranceTakeOnlyOneLife() {
        // The situation from play-testing: both ways out of the entrance are held by HARD enemies.
        Game g = game(LIBRARY, new ShortestPathChaseStrategy(), new Position(8, 5), new Position(14, 3));
        g.enemies().get(0).moveTo(new Position(3, 1));
        g.enemies().get(1).moveTo(new Position(1, 2));

        g.engine().playTurn(Direction.RIGHT); // to (2,1): the enemy at (3,1) steps onto the hero
        assertEquals(Hero.INITIAL_LIVES - 1, g.session().getHero().getLives());

        // The enemies are back far away, so the hero can leave the entrance again.
        for (Direction d : List.of(Direction.RIGHT, Direction.RIGHT, Direction.RIGHT)) {
            g.engine().playTurn(d);
        }
        assertEquals(Hero.INITIAL_LIVES - 1, g.session().getHero().getLives(), "no further life lost");
        assertEquals(GameStatus.IN_PROGRESS, g.session().getStatus());
    }
}
