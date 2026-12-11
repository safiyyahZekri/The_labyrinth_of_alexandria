package com.alexu.cse223.labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.adapter.MazeDirectory;
import com.alexu.cse223.labyrinth.domain.creation.WinnableStartCheck.Outcome;
import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.engine.SeededRandomSource;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.GreedyChaseStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.RandomWalkStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.ShortestPathChaseStrategy;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

class WinnableStartCheckTest {

    private static final EnemyMovementStrategy STAY_STILL = (enemy, hero, maze, random) -> enemy.getPosition();

    /** One corridor from the entrance to the exit, with a dead-end pocket below it at (4,2). */
    private static final Maze CORRIDOR = HardCodedMazes.fromRows("corridor",
            "#########",
            "#S.....E#",
            "####.####",
            "#########",
            "#########",
            "#########",
            "#########",
            "#########");

    /** The entrance in the middle of a corridor, so an enemy can start behind the hero. */
    private static final Maze BEHIND = HardCodedMazes.fromRows("behind",
            "##########",
            "#..S....E#",
            "##########",
            "##########",
            "##########",
            "##########",
            "##########",
            "##########");

    private static final Maze HALL = HardCodedMazes.fromRows("hall",
            "########",
            "#S....##",
            "#.....##",
            "#.....##",
            "#....E##",
            "########",
            "########",
            "########");

    @Test
    void anEnemyThatNeverMovesOutOfTheOnlyCorridorMakesTheGameUnwinnable() {
        assertFalse(new WinnableStartCheck(STAY_STILL).accepts(CORRIDOR, List.of(new Position(5, 1))));
    }

    @Test
    void anEnemyThatNeverMovesInAPocketBesideTheRouteIsHarmless() {
        assertTrue(new WinnableStartCheck(STAY_STILL).accepts(CORRIDOR, List.of(new Position(4, 2))));
    }

    @Test
    void aChaserShutBehindTheEntranceCannotFollow() {
        WinnableStartCheck check = new WinnableStartCheck(new ShortestPathChaseStrategy());
        assertTrue(check.accepts(BEHIND, List.of(new Position(1, 1))));
    }

    @Test
    void aChaserBetweenTheHeroAndTheOnlyExitWins() {
        WinnableStartCheck check = new WinnableStartCheck(new ShortestPathChaseStrategy());
        assertFalse(check.accepts(BEHIND, List.of(new Position(6, 1))));
    }

    @Test
    void aRandomWalkerInTheOnlyCorridorCanNeverBeGotPastForCertain() {
        assertFalse(new WinnableStartCheck(new RandomWalkStrategy()).accepts(CORRIDOR, List.of(new Position(6, 1))));
    }

    @Test
    void noEnemiesIsAlwaysWinnable() {
        assertTrue(new WinnableStartCheck(new ShortestPathChaseStrategy()).accepts(HALL, List.of()));
    }

    @Test
    void everyRandomDrawIsTried() {
        WinnableStartCheck check = new WinnableStartCheck(new RandomWalkStrategy());
        // The enemy in the middle of the hall can step to any of its four neighbours.
        List<Outcome> outcomes = check.outcomes(HALL, HALL.getEntrance(), List.of(new Position(3, 3)), Direction.RIGHT);
        assertEquals(4, outcomes.size());
    }

    @Test
    void wallsAndWellsAreNotWorthAMove() {
        WinnableStartCheck check = new WinnableStartCheck(STAY_STILL);
        assertTrue(check.outcomes(HALL, HALL.getEntrance(), List.of(), Direction.UP).isEmpty());
        Maze well = HardCodedMazes.fromRows("well", "########", "#SW.####", "#..E####", "########", "########", "########", "########", "########");
        assertTrue(check.outcomes(well, well.getEntrance(), List.of(), Direction.RIGHT).isEmpty());
    }

    @Test
    void aMazeTooLargeToSearchIsAccepted() {
        WinnableStartCheck check = new WinnableStartCheck(STAY_STILL, 1);
        assertTrue(check.accepts(CORRIDOR, List.of(new Position(5, 1))));
    }

    @Test
    void moreThanFourEnemiesAreNotChecked() {
        List<Position> five = List.of(new Position(1, 3), new Position(2, 3), new Position(3, 3),
                new Position(4, 3), new Position(5, 1));
        assertTrue(new WinnableStartCheck(STAY_STILL).accepts(HALL, five));
    }

    @Test
    void refusesStrategiesThatDrawDecimals() {
        EnemyMovementStrategy decimals = (enemy, hero, maze, random) -> {
            random.nextDouble();
            return enemy.getPosition();
        };
        WinnableStartCheck check = new WinnableStartCheck(decimals);
        List<Position> enemy = List.of(new Position(4, 2));
        assertThrows(UnsupportedOperationException.class, () -> check.accepts(CORRIDOR, enemy));
    }

    static Stream<Maze> shippedMazes() {
        List<Maze> mazes = new ArrayList<>();
        HardCodedMazes.availableIds().forEach(id -> mazes.add(HardCodedMazes.load(id)));
        MazeDirectory.sourcesIn(Path.of("mazes")).stream().map(MazeSource::load).forEach(mazes::add);
        return mazes.stream();
    }

    /**
     * The check plays turns in advance with its own copy of the turn; this plays thousands of real
     * turns with random hero moves and makes sure the real engine always does one of the things
     * the check said could happen.
     */
    @ParameterizedTest(name = "{0}")
    @MethodSource("shippedMazes")
    void predictsWhatTheRealEngineDoes(Maze maze) {
        List<EnemyMovementStrategy> strategies =
                List.of(new RandomWalkStrategy(), new GreedyChaseStrategy(), new ShortestPathChaseStrategy());
        for (EnemyMovementStrategy strategy : strategies) {
            WinnableStartCheck check = new WinnableStartCheck(strategy);
            for (long seed = 1; seed <= 10; seed++) {
                playAndCompare(maze, strategy, check, seed);
            }
        }
    }

    private static void playAndCompare(Maze maze, EnemyMovementStrategy strategy, WinnableStartCheck check, long seed) {
        GameSession session = new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(maze).level("TEST", strategy).seed(seed).build();
        GameEngine engine = new GameEngine(session, new SeededRandomSource(seed),
                new EventPublisher(), new StandardInhabitantFactory());
        Random heroChoices = new Random(seed);
        for (int turn = 0; turn < 300 && session.getStatus() == GameStatus.IN_PROGRESS; turn++) {
            Position hero = session.getHero().getPosition();
            List<Position> enemies = session.getEnemies().stream().map(Enemy::getPosition).toList();
            List<Direction> moves = new ArrayList<>();
            for (Direction d : Direction.values()) {
                Position to = hero.move(d);
                if (maze.isInside(to) && maze.isWalkable(to) && maze.cellAt(to).type() != CellType.WELL) {
                    moves.add(d);
                }
            }
            Direction d = moves.get(heroChoices.nextInt(moves.size()));
            List<Outcome> predicted = check.outcomes(maze, hero, enemies, d);

            List<GameEvent> events = engine.playTurn(d);

            Outcome actual;
            if (session.getStatus() == GameStatus.WON) {
                actual = Outcome.WIN;
            } else if (events.stream().anyMatch(e -> e instanceof LifeLost)) {
                actual = Outcome.CATCH;
            } else {
                actual = new Outcome(false, false, session.getHero().getPosition(),
                        session.getEnemies().stream().map(Enemy::getPosition).toList());
            }
            assertTrue(predicted.contains(actual), () -> maze.getId() + " seed " + seed + ": engine did " + actual
                    + " but the check only expected " + predicted);
        }
    }
}
