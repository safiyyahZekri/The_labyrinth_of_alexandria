package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEnded;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.GemCollected;
import com.alexu.cse223.labyrinth.domain.events.LifeLossCause;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.events.Teleported;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Complements {@code GameEngineTest} with the engine paths it does not reach: enemy movement and
 * its rejection rules, enemy contact (both directions, lethal and not), gem spawning, and
 * loophole teleporting. Uses a real maze and small fakes instead of mocks, so the tests also
 * document how the pieces work together.
 *
 * <p>Map used by every test (S entrance, E exit, W well, 1 loophole pair):
 * <pre>
 *   ########
 *   #S.....#
 *   #.W....#
 *   #..1...#
 *   #......#
 *   #....1.#
 *   #.....E#
 *   ########
 * </pre>
 */
class GameEngineScenarioTest {

    private static final String[] ROWS = {
        "########",
        "#S.....#",
        "#.W....#",
        "#..1...#",
        "#......#",
        "#....1.#",
        "#.....E#",
        "########"
    };
    private static final Position ENTRANCE = new Position(1, 1);
    private static final Position WELL = new Position(2, 2);
    private static final Position LOOPHOLE_A = new Position(3, 3);
    private static final Position LOOPHOLE_B = new Position(5, 5);

    private Maze maze;
    private Hero hero;
    private final List<Enemy> enemies = new ArrayList<>();
    private final List<Gem> gems = new ArrayList<>();
    private final Map<Enemy, Position> proposals = new HashMap<>();
    private final FixedRandom random = new FixedRandom();
    private final List<Position> gemsCreatedByFactory = new ArrayList<>();
    private GameSession session;
    private GameEngine engine;

    /** Factory that records every gem the engine asks it to create. */
    private final InhabitantFactory factory = new InhabitantFactory() {
        @Override
        public Enemy createEnemy(Position p) {
            return new Enemy(p);
        }

        @Override
        public Gem createGem(Position p) {
            gemsCreatedByFactory.add(p);
            return new Gem(p);
        }
    };

    /** Enemy that stays put unless a test registers a proposal for it (null is a valid proposal). */
    private final EnemyMovementStrategy strategy =
            (e, heroPosition, m, r) -> proposals.containsKey(e) ? proposals.get(e) : e.getPosition();

    @BeforeEach
    void setUp() {
        maze = HardCodedMazes.fromRows("test-maze", ROWS);
        hero = new Hero(maze.getEntrance());
    }

    // ---------------------------------------------------------------- enemy movement

    @Test
    void enemyMovesToTheCellProposedByTheStrategy() {
        Enemy enemy = enemyAt(5, 3);
        proposals.put(enemy, new Position(5, 2));
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(new Position(5, 2), enemy.getPosition());
    }

    @Test
    void enemyStaysWhenProposalIsAWall() {
        assertEnemyStays(new Position(6, 1), new Position(7, 1));
    }

    @Test
    void enemyStaysWhenProposalIsOutsideTheMaze() {
        assertEnemyStays(new Position(6, 1), new Position(8, 1));
    }

    @Test
    void enemyStaysWhenProposalIsAWell() {
        assertEnemyStays(new Position(3, 2), WELL);
    }

    @Test
    void enemyStaysWhenProposalIsALoophole() {
        assertEnemyStays(new Position(4, 3), LOOPHOLE_A);
    }

    @Test
    void enemyStaysWhenStrategyProposesNothing() {
        assertEnemyStays(new Position(5, 3), null);
    }

    @Test
    void enemyStaysWhenAnotherEnemyAlreadyStandsOnTheProposedCell() {
        Enemy blocker = enemyAt(4, 4);
        Enemy blocked = enemyAt(4, 5);
        proposals.put(blocked, new Position(4, 4));
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(new Position(4, 4), blocker.getPosition());
        assertEquals(new Position(4, 5), blocked.getPosition());
    }

    @Test
    void enemyMayEnterACellThatAnotherEnemyLeavesInTheSameTurn() {
        Enemy leader = enemyAt(4, 4);
        Enemy follower = enemyAt(4, 5);
        proposals.put(leader, new Position(4, 3));
        proposals.put(follower, new Position(4, 4));
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(new Position(4, 3), leader.getPosition());
        assertEquals(new Position(4, 4), follower.getPosition());
    }

    @Test
    void enemyStaysWhenProposalIsTheEntrance() {
        assertEnemyStays(new Position(1, 2), ENTRANCE);
    }

    @Test
    void enemyStaysWhenProposalJumpsMoreThanOneCell() {
        assertEnemyStays(new Position(5, 3), new Position(5, 1));
    }

    @Test
    void enemyCannotStepOntoTheLoopholeTheHeroJustTeleportedTo() {
        hero.moveTo(new Position(2, 3));
        Enemy enemy = enemyAt(5, 4);
        proposals.put(enemy, LOOPHOLE_B);
        startEngine();

        engine.playTurn(Direction.RIGHT); // onto LOOPHOLE_A, teleported to LOOPHOLE_B

        // Landing after a teleport is safe: the enemy stays next to the loophole, no life is lost.
        assertEquals(3, hero.getLives());
        assertEquals(LOOPHOLE_B, hero.getPosition());
        assertEquals(new Position(5, 4), enemy.getPosition());
    }

    @Test
    void anEnemyNextToTheEntranceCannotTakeASecondLifeInTheSameTurn() {
        // The hero falls into the well and respawns on the entrance; the enemy next to the
        // entrance tries to step onto the hero there. The entrance is safe, so only one life goes.
        hero.moveTo(new Position(2, 1));
        Enemy enemy = enemyAt(1, 2);
        proposals.put(enemy, ENTRANCE);
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.DOWN);

        assertEquals(2, hero.getLives());
        assertEquals(ENTRANCE, hero.getPosition());
        assertEquals(new Position(1, 2), enemy.getPosition());
        assertEquals(LifeLossCause.WELL, onlyEvent(events, LifeLost.class).getCause());
    }

    // ---------------------------------------------------------------- enemy contact

    @Test
    void heroWalkingIntoAnEnemyLosesALifeAndReturnsToTheEntrance() {
        hero.moveTo(new Position(4, 3));
        enemyAt(5, 3);
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(2, hero.getLives());
        assertEquals(ENTRANCE, hero.getPosition());
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        LifeLost lost = onlyEvent(events, LifeLost.class);
        assertEquals(LifeLossCause.ENEMY, lost.getCause());
        assertEquals(2, lost.getLivesLeft());
    }

    @Test
    void enemyWalkingIntoTheHeroLosesALifeAndReturnsHeroToTheEntrance() {
        hero.moveTo(new Position(4, 3));
        Enemy enemy = enemyAt(5, 4);
        proposals.put(enemy, new Position(5, 3));
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(new Position(5, 4), enemy.getPosition(), "back on its start after the catch");
        assertEquals(2, hero.getLives());
        assertEquals(ENTRANCE, hero.getPosition());
        assertEquals(LifeLossCause.ENEMY, onlyEvent(events, LifeLost.class).getCause());
    }

    @Test
    void heroWalkingIntoAnEnemyOnTheLastLifeLosesTheGame() {
        hero.loseLife();
        hero.loseLife();
        hero.moveTo(new Position(4, 3));
        enemyAt(5, 3);
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(0, hero.getLives());
        assertEquals(GameStatus.LOST, session.getStatus());
        assertEquals(GameStatus.LOST, onlyEvent(events, GameEnded.class).getStatus());
        assertThrows(GameFinishedException.class, () -> engine.playTurn(Direction.LEFT));
    }

    @Test
    void enemyWalkingIntoTheHeroOnTheLastLifeLosesTheGame() {
        hero.loseLife();
        hero.loseLife();
        hero.moveTo(new Position(4, 3));
        Enemy enemy = enemyAt(5, 4);
        proposals.put(enemy, new Position(5, 3));
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(GameStatus.LOST, session.getStatus());
        assertEquals(GameStatus.LOST, onlyEvent(events, GameEnded.class).getStatus());
    }

    // ---------------------------------------------------------------- loopholes

    @Test
    void loopholeTeleportsOnceAndDoesNotTriggerThePartner() {
        hero.moveTo(new Position(2, 3));
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(LOOPHOLE_B, hero.getPosition());
        assertEquals(3, hero.getLives());
        Teleported teleported = onlyEvent(events, Teleported.class);
        assertEquals(LOOPHOLE_A, teleported.getFrom());
        assertEquals(LOOPHOLE_B, teleported.getTo());
    }

    // ---------------------------------------------------------------- gems

    @Test
    void gemOnAnotherCellIsIgnored() {
        gems.add(new Gem(new Position(4, 4)));
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(1, session.getGems().size());
        assertEquals(0, hero.getGemsCollected());
        assertTrue(events.stream().noneMatch(e -> e instanceof GemCollected));
    }

    @Test
    void heroCollectsTheGemUnderHimEvenWhenOtherGemsComeFirstInTheList() {
        gems.add(new Gem(new Position(4, 4)));
        gems.add(new Gem(new Position(2, 1)));
        startEngine();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(1, hero.getGemsCollected());
        assertEquals(4, hero.getLives());
        assertEquals(List.of(new Position(4, 4)), session.getGems().stream().map(Gem::getPosition).toList());
        assertEquals(4, onlyEvent(events, GemCollected.class).getLives());
    }

    @Test
    void noGemSpawnsWhenTheRollIsNotBelowTheSpawnProbability() {
        random.spawnRoll = 0.99;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertTrue(session.getGems().isEmpty());
        assertEquals(0, random.nextIntCalls);
    }

    @Test
    void gemSpawnsOnAFreeCellWhenTheRollIsBelowTheSpawnProbability() {
        random.spawnRoll = 0.0;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(1, session.getGems().size());
        Position spawned = session.getGems().get(0).getPosition();
        CellType type = maze.cellAt(spawned).type();
        assertTrue(type == CellType.FLOOR || type == CellType.ENTRANCE, "spawned on " + type);
        assertNotEquals(hero.getPosition(), spawned);
    }

    @Test
    void spawnedGemsAreCreatedByTheInhabitantFactory() {
        random.spawnRoll = 0.0;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(1, gemsCreatedByFactory.size());
        assertEquals(session.getGems().get(0).getPosition(), gemsCreatedByFactory.get(0));
    }

    @Test
    void engineRequiresAFactory() {
        assertThrows(NullPointerException.class,
                () -> new GameEngine(new GameSession("s", maze, hero, enemies, gems, "TEST", strategy),
                        random, new EventPublisher(), null));
    }

    @Test
    void noGemSpawnsWhenTheBoardAlreadyHoldsTheMaximum() {
        gems.add(new Gem(new Position(4, 4)));
        gems.add(new Gem(new Position(4, 5)));
        gems.add(new Gem(new Position(4, 6)));
        random.spawnRoll = 0.0;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(3, session.getGems().size());
        assertEquals(0, random.nextIntCalls);
    }

    @Test
    void spawnCandidatesExcludeTheHeroEnemiesAndExistingGems() {
        enemyAt(6, 4);
        gems.add(new Gem(new Position(4, 4)));
        random.spawnRoll = 0.0;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        // every FLOOR/ENTRANCE cell except the three occupied ones (hero at (2,1), enemy, gem)
        assertEquals(countCells(CellType.FLOOR, CellType.ENTRANCE) - 3, random.lastBound);
        assertEquals(2, session.getGems().size());
    }

    @Test
    void noGemSpawnsWhenEveryFreeCellIsOccupied() {
        maze = HardCodedMazes.fromRows("corridor",
                "########",
                "#S..E###",
                "########",
                "########",
                "########",
                "########",
                "########",
                "########");
        hero = new Hero(maze.getEntrance());
        enemyAt(1, 1);
        enemyAt(3, 1);
        random.spawnRoll = 0.0;
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertTrue(session.getGems().isEmpty());
        assertEquals(0, random.nextIntCalls);
    }

    // ---------------------------------------------------------------- helpers

    private Enemy enemyAt(int x, int y) {
        Enemy enemy = new Enemy(new Position(x, y));
        enemies.add(enemy);
        return enemy;
    }

    /** Creates the session and engine; call after the enemies and gems for the test are set up. */
    private void startEngine() {
        session = new GameSession("test-session", maze, hero, enemies, gems, "TEST", strategy);
        EventPublisher publisher = new EventPublisher();
        publisher.subscribe(e -> { /* the returned list is what these tests inspect */ });
        engine = new GameEngine(session, random, publisher, factory);
    }

    private void assertEnemyStays(Position start, Position proposal) {
        Enemy enemy = enemyAt(start.x(), start.y());
        proposals.put(enemy, proposal);
        startEngine();

        engine.playTurn(Direction.RIGHT);

        assertEquals(start, enemy.getPosition());
    }

    private int countCells(CellType... types) {
        int count = 0;
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                CellType actual = maze.cellAt(new Position(x, y)).type();
                for (CellType wanted : types) {
                    if (actual == wanted) {
                        count++;
                    }
                }
            }
        }
        return count;
    }

    private static <T extends GameEvent> T onlyEvent(List<GameEvent> events, Class<T> type) {
        List<T> matching = events.stream().filter(type::isInstance).map(type::cast).toList();
        assertEquals(1, matching.size(), "expected exactly one " + type.getSimpleName());
        return matching.get(0);
    }

    /** Random source whose gem-spawn roll is set by the test and whose pick is always the last candidate. */
    private static final class FixedRandom implements RandomSource {
        double spawnRoll = 0.99;
        int nextIntCalls = 0;
        int lastBound = -1;

        @Override
        public int nextInt(int bound) {
            nextIntCalls++;
            lastBound = bound;
            return bound - 1;
        }

        @Override
        public double nextDouble() {
            return spawnRoll;
        }
    }
}