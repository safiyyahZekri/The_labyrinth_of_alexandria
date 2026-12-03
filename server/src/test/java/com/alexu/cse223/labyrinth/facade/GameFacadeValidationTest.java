package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.engine.GameEngine;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.events.EventLog;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.HudProjector;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers what {@code GameFacadeTest} leaves out: rejection of missing request values (which must
 * surface as {@link IllegalArgumentException}, never as a {@code NullPointerException}), and the
 * fact that a game's player name and seed live in its {@link LiveGame}. Uses plain fakes and a
 * real maze, so no mocking is involved.
 */
class GameFacadeValidationTest {

    private static final String MAZE_ID = "catacomb-1";

    private final Map<String, LiveGame> store = new HashMap<>();
    private final EnemyMovementStrategy stillStrategy = (e, hero, m, r) -> e.getPosition();
    private GameFacade facade;

    @BeforeEach
    void setUp() {
        GameRepository repository = new GameRepository() {
            @Override public void save(LiveGame g) { store.put(g.session().getId(), g); }
            @Override public Optional<LiveGame> findById(String id) { return Optional.ofNullable(store.get(id)); }
            @Override public void delete(String id) { store.remove(id); }
            @Override public Optional<Maze> findMaze(String id) {
                return MAZE_ID.equals(id) ? Optional.of(HardCodedMazes.load(MAZE_ID)) : Optional.empty();
            }
            @Override public List<Maze> allMazes() { return List.of(HardCodedMazes.load(MAZE_ID)); }
        };
        StrategyRegistry strategies = new StrategyRegistry() {
            @Override public void register(String level, EnemyMovementStrategy s) { }
            @Override public Set<String> levels() { return Set.of("EASY"); }
            @Override public EnemyMovementStrategy get(String level) { return "EASY".equals(level) ? stillStrategy : null; }
        };
        InhabitantFactory factory = new InhabitantFactory() {
            @Override public Enemy createEnemy(Position p) { return new Enemy(p); }
            @Override public Gem createGem(Position p) { return new Gem(p); }
        };
        facade = new GameFacade(repository, strategies, factory);
    }

    // ---------------------------------------------------------------- validation

    @Test
    void moveWithoutADirectionIsAnIllegalArgumentNotANullPointer() {
        String id = facade.startGame("Adham", MAZE_ID, "EASY", 1L).gameId();

        assertThrows(IllegalArgumentException.class, () -> facade.move(id, null));
    }

    @Test
    void moveWithoutADirectionIsRejectedBeforeTheGameIsLookedUp() {
        assertThrows(IllegalArgumentException.class, () -> facade.move("no-such-game", null));
    }

    @Test
    void startGameWithoutAMazeIdIsAnIllegalArgument() {
        assertThrows(IllegalArgumentException.class, () -> facade.startGame("Adham", null, "EASY", 1L));
        assertThrows(IllegalArgumentException.class, () -> facade.startGame("Adham", "  ", "EASY", 1L));
    }

    @Test
    void startGameWithoutALevelOrPlayerNameIsAnIllegalArgument() {
        assertThrows(IllegalArgumentException.class, () -> facade.startGame("Adham", MAZE_ID, null, 1L));
        assertThrows(IllegalArgumentException.class, () -> facade.startGame(null, MAZE_ID, "EASY", 1L));
        assertThrows(IllegalArgumentException.class, () -> facade.startGame("", MAZE_ID, "EASY", 1L));
    }

    @Test
    void rejectedStartsLeaveNothingInTheRepository() {
        assertThrows(IllegalArgumentException.class, () -> facade.startGame("Adham", null, "EASY", 1L));

        assertTrue(store.isEmpty());
    }

    // ---------------------------------------------------------------- name and seed live in LiveGame

    @Test
    void startGameStoresPlayerNameAndSeedInTheLiveGame() {
        GameStateDto dto = facade.startGame("Adham", MAZE_ID, "EASY", 42L);

        LiveGame stored = store.get(dto.gameId());
        assertEquals("Adham", stored.playerName());
        assertEquals(42L, stored.seed());
    }

    @Test
    void aGeneratedSeedIsStoredToo() {
        GameStateDto dto = facade.startGame("Adham", MAZE_ID, "EASY", null);

        assertNotNull(store.get(dto.gameId()).seed());
    }

    @Test
    void theStateReportsTheNameStoredInTheLiveGameNotInTheFacade() {
        LiveGame live = bareLiveGame("game-7", "Sara", 5L);
        store.put("game-7", live);

        assertEquals("Sara", facade.getGame("game-7").playerName());
    }

    @Test
    void aSecondFacadeOverTheSameRepositoryStillKnowsTheName() {
        String id = facade.startGame("Adham", MAZE_ID, "EASY", 3L).gameId();
        GameFacade other = new GameFacade(new GameRepository() {
            @Override public void save(LiveGame g) { store.put(g.session().getId(), g); }
            @Override public Optional<LiveGame> findById(String x) { return Optional.ofNullable(store.get(x)); }
            @Override public void delete(String x) { store.remove(x); }
            @Override public Optional<Maze> findMaze(String x) { return Optional.empty(); }
            @Override public List<Maze> allMazes() { return List.of(); }
        }, new StrategyRegistry() {
            @Override public void register(String l, EnemyMovementStrategy s) { }
            @Override public Set<String> levels() { return Set.of("EASY"); }
            @Override public EnemyMovementStrategy get(String l) { return stillStrategy; }
        }, new InhabitantFactory() {
            @Override public Enemy createEnemy(Position p) { return new Enemy(p); }
            @Override public Gem createGem(Position p) { return new Gem(p); }
        });

        assertEquals("Adham", other.getGame(id).playerName());
    }

    @Test
    void restartKeepsTheNameAndTheSeedAndReplaysTheSameLayout() {
        GameStateDto first = facade.startGame("Adham", MAZE_ID, "EASY", 42L);

        GameStateDto restarted = facade.restart(first.gameId());

        LiveGame stored = store.get(first.gameId());
        assertEquals("Adham", restarted.playerName());
        assertEquals("Adham", stored.playerName());
        assertEquals(42L, stored.seed());
        assertEquals(first.enemies(), restarted.enemies());
        assertEquals(first.gems(), restarted.gems());
    }

    @Test
    void restartOfAGameWithoutNameOrSeedStillWorksAndStoresASeed() {
        store.put("bare", bareLiveGame("bare", null, null));

        GameStateDto restarted = facade.restart("bare");

        assertEquals("bare", restarted.gameId());
        assertNull(restarted.playerName());
        assertNotNull(store.get("bare").seed());
    }

    @Test
    void deletedGamesAreGone() {
        String id = facade.startGame("Adham", MAZE_ID, "EASY", 1L).gameId();

        facade.deleteGame(id);

        assertThrows(GameNotFoundException.class, () -> facade.getGame(id));
    }

    // ---------------------------------------------------------------- LiveGame itself

    @Test
    void aLiveGameBuiltWithoutNameAndSeedHasNullForBoth() {
        LiveGame live = bareLiveGame("x", null, null);
        LiveGame viaShortConstructor = new LiveGame(live.session(), live.engine(), live.hud(), live.log());

        assertNull(viaShortConstructor.playerName());
        assertNull(viaShortConstructor.seed());
    }

    // ---------------------------------------------------------------- helpers

    private LiveGame bareLiveGame(String id, String playerName, Long seed) {
        Maze maze = HardCodedMazes.load(MAZE_ID);
        Hero hero = new Hero(maze.getEntrance());
        GameSession session = new GameSession(id, maze, hero, List.of(), List.of(), "EASY", stillStrategy);
        EventPublisher publisher = new EventPublisher();
        HudProjector hud = new HudProjector(hero.getLives(), hero.getPosition(), "EASY", maze.getExits());
        EventLog log = new EventLog();
        publisher.subscribe(hud);
        publisher.subscribe(log);
        RandomSource random = new RandomSource() {
            @Override public int nextInt(int bound) { return 0; }
            @Override public double nextDouble() { return 0.99; }
        };
        InhabitantFactory factory = new InhabitantFactory() {
            @Override public Enemy createEnemy(Position p) { return new Enemy(p); }
            @Override public Gem createGem(Position p) { return new Gem(p); }
        };
        GameEngine engine = new GameEngine(session, random, publisher, factory);
        return new LiveGame(session, engine, hud, log, playerName, seed);
    }
}