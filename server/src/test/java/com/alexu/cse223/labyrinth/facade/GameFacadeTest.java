package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.IllegalMoveException;
import com.alexu.cse223.labyrinth.domain.model.Cell;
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
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GameFacadeTest {

    @Mock
    private GameRepository repository;

    @Mock
    private StrategyRegistry strategies;

    @Mock
    private InhabitantFactory factory;

    @Mock
    private EnemyMovementStrategy strategy;

    @Mock
    private Maze maze;

    private GameFacade facade;
    private Position entrance;
    private Position exit;
    private Position wall;

    @BeforeEach
    void setUp() {
        facade = new GameFacade(repository, strategies, factory);
        entrance = new Position(0, 0);
        exit = new Position(3, 3);
        wall = new Position(1, 0);

        lenient().when(maze.getId()).thenReturn("maze-1");
        lenient().when(maze.getWidth()).thenReturn(4);
        lenient().when(maze.getHeight()).thenReturn(4);
        lenient().when(maze.getEntrance()).thenReturn(entrance);
        lenient().when(maze.getExits()).thenReturn(List.of(exit));
        lenient().when(maze.isInside(any())).thenAnswer(inv -> {
            Position p = inv.getArgument(0);
            return p != null && p.x() >= 0 && p.x() < 4 && p.y() >= 0 && p.y() < 4;
        });
        lenient().when(maze.isWalkable(any())).thenAnswer(inv -> !wall.equals(inv.getArgument(0)));
        lenient().when(maze.cellAt(any())).thenAnswer(inv -> {
            Position p = inv.getArgument(0);
            if (p.equals(entrance)) return new Cell(p, CellType.ENTRANCE);
            if (p.equals(exit)) return new Cell(p, CellType.EXIT);
            if (p.equals(wall)) return new Cell(p, CellType.WALL);
            return new Cell(p, CellType.FLOOR);
        });

        lenient().when(factory.createEnemy(any())).thenAnswer(inv -> new Enemy(inv.getArgument(0)));
        lenient().when(factory.createGem(any())).thenAnswer(inv -> new Gem(inv.getArgument(0)));
        lenient().when(strategy.nextMove(any(), any(), any(), any()))
                .thenAnswer(inv -> ((Enemy) inv.getArgument(0)).getPosition());
    }

    @Test
    void listMazes_shouldReturnMazeSummariesFromRepository() {
        when(repository.allMazes()).thenReturn(List.of(maze));
        // The 4 x 4 grid is open except the wall at (1, 0), so the route is the left and bottom
        // edges: 6 steps, passing 4 side openings.
        when(maze.neighbours(any())).thenAnswer(inv -> {
            Position p = inv.getArgument(0);
            List<Position> next = new ArrayList<>();
            for (Direction d : Direction.values()) {
                Position q = p.move(d);
                if (maze.isInside(q) && maze.isWalkable(q)) {
                    next.add(q);
                }
            }
            return next;
        });

        List<MazeSummaryDto> result = facade.listMazes();

        assertEquals(1, result.size());
        assertEquals("maze-1", result.get(0).id());
        assertEquals(4, result.get(0).width());
        assertEquals(4, result.get(0).height());
        assertEquals(6 + 2 * 4, result.get(0).pathDifficulty());
    }

    @Test
    void startGame_shouldCreateAndSaveLiveGameAndReturnInitialStateDto() {
        when(repository.findMaze("maze-1")).thenReturn(Optional.of(maze));
        when(strategies.get("EASY")).thenReturn(strategy);

        GameStateDto dto = facade.startGame("Adham", "maze-1", "EASY", 42L);

        assertNotNull(dto.gameId());
        assertEquals("Adham", dto.playerName());
        assertEquals("EASY", dto.level());
        assertEquals(GameStatus.IN_PROGRESS, dto.status());
        assertEquals(0, dto.turn());
        assertEquals(entrance, dto.hero());
        assertEquals(3, dto.lives());

        ArgumentCaptor<LiveGame> captor = ArgumentCaptor.forClass(LiveGame.class);
        verify(repository).save(captor.capture());
        assertEquals(dto.gameId(), captor.getValue().session().getId());
    }

    @Test
    void move_shouldAdvanceTurnAndReflectUpdatedHudDto() {
        LiveGame liveGame = buildLiveGame("game-1");
        when(repository.findById("game-1")).thenReturn(Optional.of(liveGame));

        GameStateDto state = facade.move("game-1", Direction.DOWN);

        assertEquals(1, state.turn());
        assertEquals(new Position(0, 1), state.hero());
        assertFalse(state.events().isEmpty());

        HudDto hudDto = facade.getHud("game-1");
        assertEquals(1, hudDto.turn());
        assertEquals(new Position(0, 1), hudDto.position());
        assertEquals(3, hudDto.lives());
    }

    @Test
    void move_shouldPropagateIllegalMoveExceptionWhenTargetIsWall() {
        LiveGame liveGame = buildLiveGame("game-1");
        when(repository.findById("game-1")).thenReturn(Optional.of(liveGame));

        assertThrows(IllegalMoveException.class, () -> facade.move("game-1", Direction.RIGHT));
    }

    @Test
    void pauseAndResume_shouldUpdateStatusAndBlockMoveWhilePaused() {
        LiveGame liveGame = buildLiveGame("game-1");
        when(repository.findById("game-1")).thenReturn(Optional.of(liveGame));

        GameStateDto paused = facade.pause("game-1");
        assertEquals(GameStatus.PAUSED, paused.status());
        assertThrows(GameFinishedException.class, () -> facade.move("game-1", Direction.DOWN));

        GameStateDto resumed = facade.resume("game-1");
        assertEquals(GameStatus.IN_PROGRESS, resumed.status());
    }

    @Test
    void restart_shouldResetSessionWhilePreservingGameId() {
        LiveGame liveGame = buildLiveGame("game-1");
        when(repository.findById("game-1")).thenReturn(Optional.of(liveGame));
        when(strategies.get("EASY")).thenReturn(strategy);

        facade.move("game-1", Direction.DOWN);
        GameStateDto restarted = facade.restart("game-1");

        assertEquals("game-1", restarted.gameId());
        assertEquals(0, restarted.turn());
        assertEquals(entrance, restarted.hero());
        assertEquals(GameStatus.IN_PROGRESS, restarted.status());
        verify(repository, atLeastOnce()).save(any(LiveGame.class));
    }

    @Test
    void deleteGame_shouldDeleteExistingGameFromRepository() {
        LiveGame liveGame = buildLiveGame("game-1");
        when(repository.findById("game-1")).thenReturn(Optional.of(liveGame));

        facade.deleteGame("game-1");

        verify(repository).delete("game-1");
    }

    @Test
    void shouldThrowGameNotFoundExceptionForUnknownGameId() {
        when(repository.findById("unknown")).thenReturn(Optional.empty());

        assertThrows(GameNotFoundException.class, () -> facade.getGame("unknown"));
        assertThrows(GameNotFoundException.class, () -> facade.move("unknown", Direction.DOWN));
        assertThrows(GameNotFoundException.class, () -> facade.getHud("unknown"));
        assertThrows(GameNotFoundException.class, () -> facade.pause("unknown"));
        assertThrows(GameNotFoundException.class, () -> facade.resume("unknown"));
        assertThrows(GameNotFoundException.class, () -> facade.restart("unknown"));
        assertThrows(GameNotFoundException.class, () -> facade.deleteGame("unknown"));
    }

    private LiveGame buildLiveGame(String id) {
        Hero hero = new Hero(entrance);
        GameSession session = new GameSession(id, maze, hero, List.of(), List.of(), "EASY", strategy);
        EventPublisher publisher = new EventPublisher();
        HudProjector hud = new HudProjector(hero.getLives(), hero.getPosition(), "EASY", List.of(exit));
        EventLog log = new EventLog();
        publisher.subscribe(hud);
        publisher.subscribe(log);

        RandomSource random = mock(RandomSource.class);
        lenient().when(random.nextDouble()).thenReturn(0.99);

        GameEngine engine = new GameEngine(session, random, publisher, factory);
        return new LiveGame(session, engine, hud, log);
    }
}