package com.alexu.cse223.labyrinth.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.MazeSource;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** Tests for {@link GameRegistry}. The registry is a singleton, so each test cleans up after itself. */
class GameRegistryTest {

    private final GameRegistry registry = GameRegistry.getInstance();

    @AfterEach
    void cleanUp() {
        registry.clearGames();
    }

    private static LiveGame liveGameWithId(String id) {
        GameSession session = mock(GameSession.class);
        when(session.getId()).thenReturn(id);
        return new LiveGame(session, null, null, null);
    }

    private static MazeSource sourceFor(String id) {
        return new MazeSource() {
            @Override public String id() { return id; }
            @Override public Maze load() { return HardCodedMazes.fromRows(id,
                    "########",
                    "#S.....#",
                    "#......#",
                    "#......#",
                    "#......#",
                    "#......#",
                    "#.....E#",
                    "########"); }
        };
    }

    @Test
    void getInstanceAlwaysReturnsTheSameInstance() {
        assertSame(GameRegistry.getInstance(), GameRegistry.getInstance());
    }

    @Test
    void getInstanceReturnsTheSameInstanceFromManyThreads() throws Exception {
        GameRegistry[] seen = new GameRegistry[8];
        Thread[] threads = new Thread[seen.length];
        for (int i = 0; i < threads.length; i++) {
            int index = i;
            threads[i] = new Thread(() -> seen[index] = GameRegistry.getInstance());
            threads[i].start();
        }
        for (Thread t : threads) {
            t.join();
        }
        for (GameRegistry r : seen) {
            assertSame(registry, r);
        }
    }

    @Test
    void startsWithTheHardCodedMazes() {
        for (String id : HardCodedMazes.availableIds()) {
            assertTrue(registry.findMaze(id).isPresent(), id + " should be in the catalogue");
        }
    }

    @Test
    void savedGamesCanBeFoundAndDeleted() {
        LiveGame game = liveGameWithId("g-1");

        registry.save(game);

        assertSame(game, registry.findById("g-1").orElseThrow());
        assertEquals(1, registry.gameCount());

        registry.delete("g-1");

        assertTrue(registry.findById("g-1").isEmpty());
        assertEquals(0, registry.gameCount());
    }

    @Test
    void savingTwiceUnderTheSameIdReplacesTheGame() {
        LiveGame first = liveGameWithId("g-2");
        LiveGame second = liveGameWithId("g-2");

        registry.save(first);
        registry.save(second);

        assertSame(second, registry.findById("g-2").orElseThrow());
        assertEquals(1, registry.gameCount());
    }

    @Test
    void deletingAnUnknownGameDoesNothing() {
        registry.delete("never-existed");

        assertEquals(0, registry.gameCount());
    }

    @Test
    void clearGamesRemovesEverything() {
        registry.save(liveGameWithId("a"));
        registry.save(liveGameWithId("b"));

        registry.clearGames();

        assertEquals(0, registry.gameCount());
    }

    @Test
    void loadMazesAddsEverySourceToTheCatalogue() {
        registry.loadMazes(List.of(sourceFor("test-load-a"), sourceFor("test-load-b")));

        assertEquals("test-load-a", registry.findMaze("test-load-a").orElseThrow().getId());
        assertTrue(registry.findMaze("test-load-b").isPresent());
        List<String> ids = registry.allMazes().stream().map(Maze::getId).toList();
        assertTrue(ids.containsAll(List.of("test-load-a", "test-load-b")));
    }

    @Test
    void allMazesIsSortedById() {
        registry.registerMaze(sourceFor("zzz-test").load());
        registry.registerMaze(sourceFor("aaa-test").load());

        List<String> ids = registry.allMazes().stream().map(Maze::getId).toList();

        assertEquals(ids.stream().sorted().toList(), ids);
    }

    @Test
    void findMazeOfUnknownIdIsEmpty() {
        assertTrue(registry.findMaze("no-such-maze").isEmpty());
    }

    @Test
    void nullArgumentsAreRejected() {
        assertThrows(NullPointerException.class, () -> registry.findById(null));
        assertThrows(NullPointerException.class, () -> registry.save(null));
        assertThrows(NullPointerException.class, () -> registry.delete(null));
        assertThrows(NullPointerException.class, () -> registry.findMaze(null));
        assertThrows(NullPointerException.class, () -> registry.registerMaze(null));
        assertThrows(NullPointerException.class, () -> registry.loadMazes(null));
    }
}
