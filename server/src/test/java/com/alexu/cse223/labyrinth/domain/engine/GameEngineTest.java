package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEnded;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.GemCollected;
import com.alexu.cse223.labyrinth.domain.events.HeroMoved;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.events.Teleported;
import com.alexu.cse223.labyrinth.domain.model.Cell;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.events.LifeLossCause;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GameEngineTest {

    @Mock
    private Maze maze;

    @Mock
    private EnemyMovementStrategy strategy;

    @Mock
    private RandomSource random;

    @Mock
    private EventPublisher publisher;

    private Position entrance;
    private Hero hero;
    private List<Enemy> enemies;
    private List<Gem> gems;
    private GameSession session;
    private GameEngine engine;

    @BeforeEach
    void setUp() {
        entrance = new Position(0, 0);
        hero = new Hero(new Position(1, 1));
        enemies = new ArrayList<>();
        gems = new ArrayList<>();

        lenient().when(maze.getWidth()).thenReturn(5);
        lenient().when(maze.getHeight()).thenReturn(5);
        lenient().when(maze.getEntrance()).thenReturn(entrance);
        lenient().when(maze.isInside(any())).thenAnswer(inv -> {
            Position p = inv.getArgument(0);
            return p != null && p.x() >= 0 && p.x() < 5 && p.y() >= 0 && p.y() < 5;
        });
        lenient().when(maze.isWalkable(any())).thenReturn(true);
        lenient().when(maze.cellAt(any())).thenAnswer(inv -> new Cell(inv.getArgument(0), CellType.FLOOR));
        lenient().when(random.nextDouble()).thenReturn(0.99);

        rebuildSession();
    }

    /**
     * Creates a fresh session and engine from the current test fields.
     *
     * <p>{@link GameSession} copies the enemy list in its constructor, so a test that adds an
     * enemy after {@link #setUp()} must call this again for the session to see it.
     */
    private void rebuildSession() {
        session = new GameSession("test-session", maze, hero, enemies, gems, "EASY", strategy);
        engine = new GameEngine(session, random, publisher);
    }

    @Test
    void mainFlow_shouldMoveHeroIncrementTurnAndPublishHeroMoved() {
        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(new Position(2, 1), hero.getPosition());
        assertEquals(1, session.getTurnNumber());
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(1, events.size());
        assertInstanceOf(HeroMoved.class, events.get(0));
        verify(publisher, times(1)).publish(any(HeroMoved.class));
    }

    @Test
    void flow1a_shouldDoNothingWhenGameAlreadyFinished() {
        session.markWon();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertTrue(events.isEmpty());
        assertEquals(new Position(1, 1), hero.getPosition());
        assertEquals(0, session.getTurnNumber());
        verifyNoInteractions(publisher, strategy);
    }

    @Test
    void shouldRejectMovesWhilePausedWithoutResumingOrAdvancingTurn() {
        session.pause();

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertTrue(events.isEmpty());
        assertEquals(GameStatus.PAUSED, session.getStatus());
        assertEquals(new Position(1, 1), hero.getPosition());
        assertEquals(0, session.getTurnNumber());
        verifyNoInteractions(publisher, strategy);
    }

    @Test
    void flow2a_shouldRejectWallOrOutOfBoundsWithoutIncrementingTurnOrMovingEnemies() {
        Position wallPos = new Position(2, 1);
        when(maze.isWalkable(wallPos)).thenReturn(false);

        List<GameEvent> wallEvents = engine.playTurn(Direction.RIGHT);
        assertTrue(wallEvents.isEmpty());
        assertEquals(new Position(1, 1), hero.getPosition());
        assertEquals(0, session.getTurnNumber());
        verifyNoInteractions(strategy, publisher);

        hero.moveTo(new Position(0, 0));
        List<GameEvent> boundsEvents = engine.playTurn(Direction.LEFT);
        assertTrue(boundsEvents.isEmpty());
        assertEquals(0, session.getTurnNumber());
    }

    @Test
    void flow4a_shouldWinGameImmediatelyOnExit() {
        Position exitPos = new Position(2, 1);
        when(maze.cellAt(exitPos)).thenReturn(new Cell(exitPos, CellType.EXIT));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(exitPos, hero.getPosition());
        assertEquals(GameStatus.WON, session.getStatus());
        assertTrue(session.isFinished());
        assertEquals(1, session.getTurnNumber());
        assertTrue(events.stream().anyMatch(e -> e instanceof GameEnded ended && ended.getStatus() == GameStatus.WON));
        verifyNoInteractions(strategy);
    }

    @Test
    void flow4b_shouldLoseLifeRespawnAtEntranceAndEmitRespawnHeroMovedOnWell() {
        Position wellPos = new Position(2, 1);
        when(maze.cellAt(wellPos)).thenReturn(new Cell(wellPos, CellType.WELL));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(entrance, hero.getPosition());
        assertEquals(2, hero.getLives());
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());

        List<HeroMoved> movedEvents = events.stream()
                .filter(HeroMoved.class::isInstance)
                .map(HeroMoved.class::cast)
                .toList();
        assertEquals(2, movedEvents.size());
        assertEquals(new Position(1, 1), movedEvents.get(0).getFrom());
        assertEquals(wellPos, movedEvents.get(0).getTo());
        assertEquals(wellPos, movedEvents.get(1).getFrom());
        assertEquals(entrance, movedEvents.get(1).getTo());
        assertTrue(events.stream().anyMatch(e -> e instanceof LifeLost lost && lost.getCause() == LifeLossCause.WELL));
    }

    @Test
    void flow4c_shouldTeleportThroughLoopholeWithoutRetriggeringDestination() {
        Position holeA = new Position(2, 1);
        Position holeB = new Position(4, 4);
        when(maze.cellAt(holeA)).thenReturn(new Cell(holeA, CellType.LOOPHOLE));
        when(maze.partnerOf(holeA)).thenReturn(holeB);

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(holeB, hero.getPosition());
        assertEquals(3, hero.getLives());
        assertTrue(events.stream().anyMatch(e -> e instanceof Teleported));
    }

    @Test
    void flow4d_shouldCollectGemAndGainLifeCappedAtFive() {
        hero.gainLife();
        hero.gainLife();
        session.addGem(new Gem(new Position(2, 1)));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(5, hero.getLives());
        assertEquals(1, hero.getGemsCollected());
        assertTrue(session.getGems().isEmpty());
        assertTrue(events.stream().anyMatch(e -> e instanceof GemCollected));
    }

    @Test
    void flow4e_shouldLoseLifeWhenHeroStepsOntoEnemy() {
        Enemy enemy = new Enemy(new Position(2, 1));
        enemies.add(enemy);
        rebuildSession();
        when(strategy.nextMove(eq(enemy), any(), any(), any())).thenReturn(new Position(2, 2));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(entrance, hero.getPosition());
        assertEquals(2, hero.getLives());
        assertTrue(events.stream().anyMatch(e -> e instanceof LifeLost lost && lost.getCause() == LifeLossCause.ENEMY));
    }

    @Test
    void flow6a_shouldLoseLifeWhenEnemyMovesOntoHero() {
        Enemy enemy = new Enemy(new Position(2, 2));
        enemies.add(enemy);
        rebuildSession();
        when(strategy.nextMove(enemy, new Position(2, 1), maze, random)).thenReturn(new Position(2, 1));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(entrance, hero.getPosition());
        assertEquals(2, hero.getLives());
        assertTrue(events.stream().anyMatch(e -> e instanceof LifeLost lost && lost.getCause() == LifeLossCause.ENEMY));
    }

    @Test
    void flowStarA_shouldLoseGameWhenLivesReachZero() {
        hero.loseLife();
        hero.loseLife();
        Position wellPos = new Position(2, 1);
        when(maze.cellAt(wellPos)).thenReturn(new Cell(wellPos, CellType.WELL));

        List<GameEvent> events = engine.playTurn(Direction.RIGHT);

        assertEquals(0, hero.getLives());
        assertEquals(GameStatus.LOST, session.getStatus());
        assertTrue(session.isFinished());
        assertTrue(events.stream().anyMatch(e -> e instanceof GameEnded ended && ended.getStatus() == GameStatus.LOST));
    }
}