package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import com.alexu.cse223.labyrinth.testsupport.MutableClock;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The elapsed-time and gems-collected fields of the facade's {@link GameStateDto}. Uses real
 * objects, a tiny in-memory repository and a hand-moved clock, so it needs no mocks and no sleeping.
 */
class GameFacadeElapsedTest {

    private static final String WALLS = "##############";
    private static final String CATACOMB_1 = HardCodedMazes.CATACOMB_1;
    private static final String QUICK_WIN = "quick-win";

    private MutableClock clock;
    private InMemoryRepository repository;
    private GameFacade facade;

    @BeforeEach
    void setUp() {
        clock = new MutableClock();
        repository = new InMemoryRepository();
        repository.addMaze(HardCodedMazes.load(CATACOMB_1));
        // The exit is right next to the entrance, so a single RIGHT move wins the game.
        repository.addMaze(HardCodedMazes.fromRows(QUICK_WIN,
                WALLS, "#SE..........#", WALLS, WALLS, WALLS, WALLS, WALLS, WALLS));
        facade = new GameFacade(repository, new StrategyRegistry(), new StandardInhabitantFactory(), clock);
    }

    private String startGame(String mazeId) {
        return facade.startGame("Ann", mazeId, StrategyRegistry.EASY, 7L).gameId();
    }

    @Test
    void aNewGameStartsWithZeroElapsedTimeAndZeroGems() {
        GameStateDto state = facade.startGame("Ann", CATACOMB_1, StrategyRegistry.EASY, 7L);

        assertEquals(0L, state.elapsedMillis());
        assertEquals(0, state.gemsCollected());
        assertEquals(GameStatus.IN_PROGRESS, state.status());
    }

    @Test
    void getGameReportsTheTimeThatPassedWhilePlaying() {
        String id = startGame(CATACOMB_1);

        clock.advanceMillis(2_500);
        assertEquals(2_500L, facade.getGame(id).elapsedMillis());

        clock.advanceMillis(500);
        assertEquals(3_000L, facade.getGame(id).elapsedMillis());
    }

    @Test
    void theMoveResponseCarriesTheElapsedTime() {
        String id = startGame(CATACOMB_1);
        clock.advanceMillis(1_000);

        GameStateDto state = facade.move(id, Direction.DOWN);

        assertEquals(1, state.turn());
        assertEquals(1_000L, state.elapsedMillis());
    }

    @Test
    void pauseFreezesTheTimeAndResumeContinuesIt() {
        String id = startGame(CATACOMB_1);
        clock.advanceMillis(1_000);

        GameStateDto paused = facade.pause(id);
        assertEquals(GameStatus.PAUSED, paused.status());
        assertEquals(1_000L, paused.elapsedMillis());

        clock.advanceMillis(30_000);
        assertEquals(1_000L, facade.getGame(id).elapsedMillis(), "30 paused seconds must not count");

        GameStateDto resumed = facade.resume(id);
        assertEquals(GameStatus.IN_PROGRESS, resumed.status());
        assertEquals(1_000L, resumed.elapsedMillis());

        clock.advanceMillis(200);
        assertEquals(1_200L, facade.getGame(id).elapsedMillis());
    }

    @Test
    void restartStartsTheClockFromZeroAgain() {
        String id = startGame(CATACOMB_1);
        clock.advanceMillis(4_000);

        GameStateDto fresh = facade.restart(id);
        assertEquals(id, fresh.gameId());
        assertEquals(0, fresh.turn());
        assertEquals(0L, fresh.elapsedMillis());

        clock.advanceMillis(300);
        assertEquals(300L, facade.getGame(id).elapsedMillis());
    }

    @Test
    void restartingAPausedGameGivesARunningGameWithZeroTime() {
        String id = startGame(CATACOMB_1);
        clock.advanceMillis(2_000);
        facade.pause(id);

        GameStateDto fresh = facade.restart(id);

        assertEquals(GameStatus.IN_PROGRESS, fresh.status());
        assertEquals(0L, fresh.elapsedMillis());
    }

    @Test
    void winningFreezesTheTime() {
        String id = startGame(QUICK_WIN);
        clock.advanceMillis(1_000);

        GameStateDto won = facade.move(id, Direction.RIGHT);
        assertEquals(GameStatus.WON, won.status());
        assertEquals(1_000L, won.elapsedMillis());

        clock.advanceMillis(5_000);
        assertEquals(1_000L, facade.getGame(id).elapsedMillis());
    }

    @Test
    void gemsCollectedComesFromTheHero() {
        String id = startGame(CATACOMB_1);
        LiveGame live = repository.findById(id).orElseThrow();
        live.session().getHero().incrementGemsCollected();
        live.session().getHero().incrementGemsCollected();

        assertEquals(2, facade.getGame(id).gemsCollected());
    }

    @Test
    void theHudStartsAtTheEntranceAndFollowsTheHeroAfterAMove() {
        String id = startGame(CATACOMB_1);

        HudDto start = facade.getHud(id);
        assertEquals(3, start.lives());
        assertEquals(new Position(1, 1), start.position());
        assertEquals(0, start.turn());
        assertEquals(0, start.gemsCollected());
        assertTrue(start.bearingDegrees() >= 0.0 && start.bearingDegrees() < 360.0);

        facade.move(id, Direction.DOWN);
        HudDto afterMove = facade.getHud(id);
        assertEquals(new Position(1, 2), afterMove.position());
        assertEquals(1, afterMove.turn());
    }

    @Test
    void theMazeListDescribesEveryMazeFromTheEasiestPath() {
        List<MazeSummaryDto> mazes = facade.listMazes();

        // quick-win: one step, no wrong turn (1); catacomb-1: 17 steps and 4 side openings (17 + 2 * 4).
        assertEquals(List.of(new MazeSummaryDto(QUICK_WIN, 14, 8, 1), new MazeSummaryDto(CATACOMB_1, 12, 10, 25)), mazes);
    }

    @Test
    void startingWithAnUnknownMazeOrLevelIsRejected() {
        assertThrows(MazeNotFoundException.class,
                () -> facade.startGame("Ann", "no-such-maze", StrategyRegistry.EASY, 7L));

        IllegalArgumentException unknownLevel = assertThrows(IllegalArgumentException.class,
                () -> facade.startGame("Ann", CATACOMB_1, "IMPOSSIBLE", 7L));
        assertTrue(unknownLevel.getMessage().contains("Unknown level"));
    }

    @Test
    void theThreeArgumentConstructorUsesTheSystemClock() {
        GameFacade realClock = new GameFacade(repository, new StrategyRegistry(), new StandardInhabitantFactory());
        String id = realClock.startGame("Ann", CATACOMB_1, StrategyRegistry.EASY, 7L).gameId();

        long elapsed = realClock.getGame(id).elapsedMillis();
        assertTrue(elapsed >= 0L && elapsed < 60_000L, "a game that just started has almost no elapsed time");
    }

    @Test
    void aNullClockIsRejected() {
        assertThrows(NullPointerException.class,
                () -> new GameFacade(repository, new StrategyRegistry(), new StandardInhabitantFactory(), null));
    }

    @Test
    void gettingAnUnknownGameStillFailsWithNotFound() {
        assertThrows(GameNotFoundException.class, () -> facade.getGame("does-not-exist"));
    }

    /** The smallest possible {@link GameRepository}: two maps. */
    private static final class InMemoryRepository implements GameRepository {

        private final Map<String, LiveGame> games = new HashMap<>();
        private final Map<String, Maze> mazes = new LinkedHashMap<>();

        void addMaze(Maze maze) {
            mazes.put(maze.getId(), maze);
        }

        @Override
        public Optional<LiveGame> findById(String gameId) {
            return Optional.ofNullable(games.get(gameId));
        }

        @Override
        public void save(LiveGame game) {
            games.put(game.session().getId(), game);
        }

        @Override
        public void delete(String gameId) {
            games.remove(gameId);
        }

        @Override
        public List<Maze> allMazes() {
            return List.copyOf(mazes.values());
        }

        @Override
        public Optional<Maze> findMaze(String mazeId) {
            return Optional.ofNullable(mazes.get(mazeId));
        }
    }
}
