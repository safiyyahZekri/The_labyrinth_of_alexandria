package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.config.GameConfig;
import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.WinnableStartCheck;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** HARD games started from seeds prepared in advance, so the player does not wait. */
class GameFacadeHardSeedsTest {

    private static final String MAZE_ID = HardCodedMazes.CATACOMB_1;

    private final StrategyRegistry strategies = new StrategyRegistry();
    private InMemoryRepository repository;
    private GameFacade facade;

    @BeforeEach
    void setUp() {
        repository = new InMemoryRepository();
        repository.mazes.put(MAZE_ID, HardCodedMazes.load(MAZE_ID));
        repository.mazes.put(HardCodedMazes.CATACOMB_2, HardCodedMazes.load(HardCodedMazes.CATACOMB_2));
        facade = new GameFacade(repository, strategies, new StandardInhabitantFactory());
    }

    @Test
    void prepareFillsEveryMazeUpToTheTarget() {
        assertEquals(4, facade.prepareHardSeeds(2));

        assertEquals(2, facade.preparedHardSeeds(MAZE_ID).size());
        assertEquals(2, facade.preparedHardSeeds(HardCodedMazes.CATACOMB_2).size());
        assertEquals(0, facade.prepareHardSeeds(2), "already full");
        assertEquals(2, facade.prepareHardSeeds(3), "one more for each maze");
    }

    @Test
    void aHardGameWithoutASeedUsesAPreparedOne() {
        facade.prepareHardSeeds(3);

        GameStateDto state = facade.startGame("Ann", MAZE_ID, StrategyRegistry.HARD, null);

        Long seed = repository.findById(state.gameId()).orElseThrow().seed();
        assertTrue(facade.preparedHardSeeds(MAZE_ID).contains(seed), seed + " is not a prepared seed");
    }

    @Test
    void aPreparedSeedGivesTheSameGameAsCheckingItWhileThePlayerWaits() {
        facade.prepareHardSeeds(3);
        Maze maze = repository.mazes.get(MAZE_ID);
        EnemyMovementStrategy hard = strategies.get(StrategyRegistry.HARD);

        for (long seed : facade.preparedHardSeeds(MAZE_ID)) {
            List<Position> expected = new GameSessionBuilder(new StandardInhabitantFactory())
                    .maze(maze).level(StrategyRegistry.HARD, hard).seed(seed)
                    .startCheck(new WinnableStartCheck(hard)).build()
                    .getEnemies().stream().map(Enemy::getPosition).toList();

            GameStateDto state = facade.startGame("Ann", MAZE_ID, StrategyRegistry.HARD, seed);

            assertEquals(expected, state.enemies(), "seed " + seed);
            assertTrue(new WinnableStartCheck(hard).accepts(maze, state.enemies()), "seed " + seed);
        }
    }

    @Test
    void otherLevelsDoNotUseThePool() {
        facade.prepareHardSeeds(2);

        GameStateDto state = facade.startGame("Ann", MAZE_ID, StrategyRegistry.EASY, null);

        Long seed = repository.findById(state.gameId()).orElseThrow().seed();
        assertFalse(facade.preparedHardSeeds(MAZE_ID).contains(seed));
    }

    @Test
    void withoutPreparedSeedsAHardGameStillStarts() {
        GameStateDto state = facade.startGame("Ann", MAZE_ID, StrategyRegistry.HARD, null);

        assertEquals(StrategyRegistry.HARD, state.level());
        assertTrue(facade.preparedHardSeeds(MAZE_ID).isEmpty());
    }

    @Test
    void theStartUpRunnerPreparesSeedsInTheBackground(@TempDir Path dir) throws Exception {
        new GameConfig().hardSeedWarmUp(facade, 1, dir.resolve("none.txt").toString()).run(null);

        long deadline = System.currentTimeMillis() + 10_000;
        while (facade.preparedHardSeeds(HardCodedMazes.CATACOMB_2).isEmpty() && System.currentTimeMillis() < deadline) {
            Thread.sleep(20);
        }
        assertEquals(1, facade.preparedHardSeeds(MAZE_ID).size());
        assertEquals(1, facade.preparedHardSeeds(HardCodedMazes.CATACOMB_2).size());
    }

    @Test
    void theStartUpRunnerDoesNothingWhenTurnedOffAndThereIsNoFile(@TempDir Path dir) throws Exception {
        new GameConfig().hardSeedWarmUp(facade, 0, dir.resolve("none.txt").toString()).run(null);

        assertTrue(facade.preparedHardSeeds(MAZE_ID).isEmpty());
    }

    @Test
    void theStartUpRunnerReadsTheSeedFileWithoutSearching(@TempDir Path dir) throws Exception {
        facade.prepareHardSeeds(3);
        Path file = dir.resolve("hard-seeds.txt");
        HardSeedFile.write(file, facade.hardSeedEntries());
        GameFacade fresh = new GameFacade(repository, strategies, new StandardInhabitantFactory());

        new GameConfig().hardSeedWarmUp(fresh, 0, file.toString()).run(null); // 0: no background search

        assertEquals(facade.preparedHardSeeds(MAZE_ID), fresh.preparedHardSeeds(MAZE_ID));
        assertEquals(facade.preparedHardSeeds(HardCodedMazes.CATACOMB_2), fresh.preparedHardSeeds(HardCodedMazes.CATACOMB_2));
    }

    @Test
    void seedsFromTheFileGiveTheSameGameAsCheckingWhileThePlayerWaits() {
        facade.prepareHardSeeds(5);
        GameFacade fresh = new GameFacade(repository, strategies, new StandardInhabitantFactory());
        facade.hardSeedEntries().forEach(fresh::useHardSeeds);
        Maze maze = repository.mazes.get(MAZE_ID);
        EnemyMovementStrategy hard = strategies.get(StrategyRegistry.HARD);

        for (long seed : fresh.preparedHardSeeds(MAZE_ID)) {
            List<Position> expected = new GameSessionBuilder(new StandardInhabitantFactory())
                    .maze(maze).level(StrategyRegistry.HARD, hard).seed(seed)
                    .startCheck(new WinnableStartCheck(hard)).build()
                    .getEnemies().stream().map(Enemy::getPosition).toList();

            assertEquals(expected, fresh.startGame("Ann", MAZE_ID, StrategyRegistry.HARD, seed).enemies(), "seed " + seed);
        }
    }

    @Test
    void seedsOfAMazeThatChangedAreIgnored() {
        facade.prepareHardSeeds(2);
        HardSeedFile.Entry entry = facade.hardSeedEntries().get(0);
        HardSeedFile.Entry stale = new HardSeedFile.Entry(entry.mazeId(), "0000000000000000", entry.seeds());
        GameFacade fresh = new GameFacade(repository, strategies, new StandardInhabitantFactory());

        assertEquals(0, fresh.useHardSeeds(stale));
        assertEquals(0, fresh.useHardSeeds(new HardSeedFile.Entry("no-such-maze", entry.fingerprint(), entry.seeds())));
        assertTrue(fresh.preparedHardSeeds(entry.mazeId()).isEmpty());
    }

    @Test
    void aSeedWhoseDrawTheBuilderNeverReachesIsSkipped() {
        Maze maze = repository.mazes.get(MAZE_ID);
        HardSeedFile.Entry entry = new HardSeedFile.Entry(MAZE_ID, HardSeedFile.fingerprint(maze),
                List.of(new HardSeedFile.PreparedSeed(7, GameSessionBuilder.MAX_START_DRAWS + 1)));

        assertEquals(0, facade.useHardSeeds(entry));
    }

    private static final class InMemoryRepository implements GameRepository {
        final Map<String, Maze> mazes = new LinkedHashMap<>();
        final Map<String, LiveGame> games = new HashMap<>();

        @Override public Optional<LiveGame> findById(String gameId) { return Optional.ofNullable(games.get(gameId)); }
        @Override public void save(LiveGame game) { games.put(game.session().getId(), game); }
        @Override public void delete(String gameId) { games.remove(gameId); }
        @Override public List<Maze> allMazes() { return List.copyOf(mazes.values()); }
        @Override public Optional<Maze> findMaze(String mazeId) { return Optional.ofNullable(mazes.get(mazeId)); }
    }
}
