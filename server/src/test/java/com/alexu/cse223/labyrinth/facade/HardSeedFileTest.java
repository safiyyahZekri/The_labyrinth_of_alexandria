package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.facade.HardSeedFile.Entry;
import com.alexu.cse223.labyrinth.facade.HardSeedFile.PreparedSeed;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class HardSeedFileTest {

    @Test
    void whatIsWrittenIsReadBack(@TempDir Path dir) {
        Path file = dir.resolve("seeds.txt");
        List<Entry> entries = List.of(
                new Entry("a", "0123456789abcdef", List.of(new PreparedSeed(-5, 1), new PreparedSeed(42, 3))),
                new Entry("b", "fedcba9876543210", List.of()));

        HardSeedFile.write(file, entries);

        assertEquals(entries, HardSeedFile.read(file));
    }

    @Test
    void aMissingFileHasNoEntries(@TempDir Path dir) {
        assertTrue(HardSeedFile.read(dir.resolve("none.txt")).isEmpty());
    }

    @Test
    void commentsAndBlankLinesAreSkipped() {
        assertEquals(List.of(new Entry("a", "f", List.of(new PreparedSeed(9, 2)))),
                HardSeedFile.parse(List.of("# comment", "", "  a f 9:2  ")));
    }

    @Test
    void malformedLinesAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> HardSeedFile.parse(List.of("only-an-id")));
        assertThrows(IllegalArgumentException.class, () -> HardSeedFile.parse(List.of("a f 9")));
        assertThrows(IllegalArgumentException.class, () -> HardSeedFile.parse(List.of("a f x:1")));
        assertThrows(IllegalArgumentException.class, () -> HardSeedFile.parse(List.of("a f 9:0")));
    }

    @Test
    void theFingerprintFollowsTheLayoutNotTheObject() {
        String one = HardSeedFile.fingerprint(HardCodedMazes.load(HardCodedMazes.CATACOMB_1));

        assertEquals(one, HardSeedFile.fingerprint(HardCodedMazes.load(HardCodedMazes.CATACOMB_1)));
        assertNotEquals(one, HardSeedFile.fingerprint(HardCodedMazes.load(HardCodedMazes.CATACOMB_2)));
        assertEquals(16, one.length());
    }
}
