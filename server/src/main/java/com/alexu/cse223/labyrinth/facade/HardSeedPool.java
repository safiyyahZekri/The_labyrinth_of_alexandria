package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.OptionalLong;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ThreadLocalRandom;

/**
 * The seeds whose HARD game on a maze has already been set up once, so their start checks are
 * remembered and a new game with one of them starts at once. Filled from the shipped seed file
 * ({@link GameFacade#useHardSeeds(HardSeedFile.Entry)}) and in the background by
 * {@link GameFacade#prepareHardSeeds(int)}; safe to share between threads.
 *
 * <p>Seeds are kept per maze object (see {@code CachingStartCheck}), so a maze that is loaded
 * again starts with an empty pool.
 */
final class HardSeedPool {

    private final Map<Maze, List<HardSeedFile.PreparedSeed>> seeds = new ConcurrentHashMap<>();

    void add(Maze maze, HardSeedFile.PreparedSeed seed) {
        seeds.computeIfAbsent(Objects.requireNonNull(maze, "maze"), m -> new CopyOnWriteArrayList<>()).add(seed);
    }

    int size(Maze maze) {
        List<HardSeedFile.PreparedSeed> list = seeds.get(maze);
        return list == null ? 0 : list.size();
    }

    /**
     * One of the maze's prepared seeds, chosen at random so players do not all get the same
     * game. This choice is not part of a game's replay: the chosen seed is stored with the game.
     */
    OptionalLong pick(Maze maze) {
        List<HardSeedFile.PreparedSeed> list = seeds.get(maze);
        if (list == null || list.isEmpty()) {
            return OptionalLong.empty();
        }
        return OptionalLong.of(list.get(ThreadLocalRandom.current().nextInt(list.size())).seed());
    }

    List<HardSeedFile.PreparedSeed> seedsFor(Maze maze) {
        return List.copyOf(seeds.getOrDefault(maze, List.of()));
    }
}
