package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Cell;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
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
class GameSessionBuilderTest {

    @Mock
    private Maze maze;

    @Mock
    private EnemyMovementStrategy strategy;

    @Mock
    private InhabitantFactory factory;

    private Position entrance;
    private Position exit;

    @BeforeEach
    void setUp() {
        entrance = new Position(0, 0);
        exit = new Position(4, 4);

        lenient().when(maze.getWidth()).thenReturn(5);
        lenient().when(maze.getHeight()).thenReturn(5);
        lenient().when(maze.getEntrance()).thenReturn(entrance);
        lenient().when(maze.getExits()).thenReturn(List.of(exit));
        lenient().when(maze.isInside(any())).thenReturn(true);
        lenient().when(maze.isWalkable(any())).thenReturn(true);
        lenient().when(maze.cellAt(any())).thenAnswer(inv -> {
            Position p = inv.getArgument(0);
            if (p.equals(entrance)) return new Cell(p, CellType.ENTRANCE);
            if (p.equals(exit)) return new Cell(p, CellType.EXIT);
            return new Cell(p, CellType.FLOOR);
        });

        lenient().when(factory.createEnemy(any())).thenAnswer(inv -> new Enemy(inv.getArgument(0)));
        lenient().when(factory.createGem(any())).thenAnswer(inv -> new Gem(inv.getArgument(0)));
    }

    @Test
    void shouldApplyDefaultEnemyCountAndInitializeHeroAtEntrance() {
        GameSession session = new GameSessionBuilder(factory)
                .maze(maze)
                .level("EASY", strategy)
                .seed(42L)
                .build();

        assertNotNull(session.getId());
        assertSame(maze, session.getMaze());
        assertEquals("EASY", session.getLevelName());
        assertSame(strategy, session.getStrategy());
        assertEquals(GameStatus.IN_PROGRESS, session.getStatus());
        assertEquals(0, session.getTurnNumber());
        assertEquals(entrance, session.getHero().getPosition());
        assertEquals(2, session.getEnemies().size());
        verify(factory, times(2)).createEnemy(any());
    }

    @Test
    void shouldApplyCustomEnemyCountMaxGemsAndGemRate() {
        GameSession session = new GameSessionBuilder(factory)
                .maze(maze)
                .level("HARD", strategy)
                .seed(7L)
                .enemyCount(4)
                .maxGems(5)
                .gemRate(0.40)
                .build();

        assertEquals(4, session.getEnemies().size());
        assertTrue(session.getGems().size() <= 5);
        session.getEnemies().forEach(enemy -> {
            assertNotEquals(entrance, enemy.getPosition());
            assertNotEquals(exit, enemy.getPosition());
        });
    }

    @Test
    void shouldProduceIdenticalInitialPlacementsForIdenticalSeeds() {
        GameSession first = new GameSessionBuilder(factory)
                .maze(maze)
                .level("MEDIUM", strategy)
                .seed(12345L)
                .enemyCount(3)
                .build();

        GameSession second = new GameSessionBuilder(factory)
                .maze(maze)
                .level("MEDIUM", strategy)
                .seed(12345L)
                .enemyCount(3)
                .build();

        List<Position> firstEnemies = first.getEnemies().stream().map(Enemy::getPosition).toList();
        List<Position> secondEnemies = second.getEnemies().stream().map(Enemy::getPosition).toList();
        assertEquals(firstEnemies, secondEnemies);
    }

    @Test
    void shouldThrowIllegalStateExceptionWhenRequiredConfigurationIsMissing() {
        assertThrows(IllegalStateException.class, () ->
                new GameSessionBuilder(factory).level("EASY", strategy).build());

        assertThrows(IllegalStateException.class, () ->
                new GameSessionBuilder(factory).maze(maze).build());

        assertThrows(IllegalStateException.class, () ->
                new GameSessionBuilder(null).maze(maze).level("EASY", strategy).build());
    }
}