package com.alexu.cse223.labyrinth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.GameSessionBuilder;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.WinnableStartCheck;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.strategy.ShortestPathChaseStrategy;
import com.alexu.cse223.labyrinth.facade.HardSeedFile;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * The shipped seed file (server/hard-seeds.txt) is up to date: it covers every shipped maze as it
 * is now, and its seeds still pass the real winnable-start check. If this fails, a maze or the
 * HARD rules changed: run PrepareHardSeeds (see docs/DESIGN.md, decision 12).
 */
class ShippedHardSeedsTest {

    /** How many seeds each maze should have in the shipped file. */
    private static final int SEEDS_PER_MAZE = 30;

    private static final Map<String, HardSeedFile.Entry> FILE = HardSeedFile.read(Path.of("hard-seeds.txt")).stream()
            .collect(Collectors.toMap(HardSeedFile.Entry::mazeId, Function.identity()));

    @ParameterizedTest(name = "{0}")
    @MethodSource("com.alexu.cse223.labyrinth.ShippedMazesTest#shippedMazes")
    void theFileCoversTheMazeAsItIsNow(Maze maze) {
        HardSeedFile.Entry entry = FILE.get(maze.getId());

        assertNotNull(entry, maze.getId() + " is not in hard-seeds.txt: run PrepareHardSeeds");
        assertEquals(HardSeedFile.fingerprint(maze), entry.fingerprint(),
                maze.getId() + " changed since its seeds were prepared: run PrepareHardSeeds");
        assertTrue(entry.seeds().size() >= SEEDS_PER_MAZE, maze.getId() + " has only " + entry.seeds().size() + " seeds");
    }

    /** The first seed of each maze is checked for real, so a change in the HARD rules is noticed. */
    @ParameterizedTest(name = "{0}")
    @MethodSource("com.alexu.cse223.labyrinth.ShippedMazesTest#shippedMazes")
    void itsFirstSeedStillPassesTheRealCheckAtTheSameDraw(Maze maze) {
        HardSeedFile.Entry entry = FILE.get(maze.getId());
        assertNotNull(entry, maze.getId() + " is not in hard-seeds.txt: run PrepareHardSeeds");
        HardSeedFile.PreparedSeed first = entry.seeds().get(0);
        ShortestPathChaseStrategy hard = new ShortestPathChaseStrategy();
        WinnableStartCheck real = new WinnableStartCheck(hard);
        List<Boolean> answers = new ArrayList<>();

        new GameSessionBuilder(new StandardInhabitantFactory())
                .maze(maze).level("HARD", hard).seed(first.seed())
                .startCheck((m, starts) -> record(answers, real.accepts(m, starts)))
                .build();

        List<Boolean> expected = new ArrayList<>(Collections.nCopies(first.draw() - 1, false));
        expected.add(true);
        assertEquals(expected, answers, maze.getId() + " seed " + first.seed());
    }

    private static boolean record(List<Boolean> answers, boolean answer) {
        answers.add(answer);
        return answer;
    }
}
