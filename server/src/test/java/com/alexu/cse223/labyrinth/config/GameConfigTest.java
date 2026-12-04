package com.alexu.cse223.labyrinth.config;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.repository.GameRepository;
import org.junit.jupiter.api.Test;

/** Checks that the maze files really reach the repository the controllers use. */
class GameConfigTest {

    @Test
    void theRepositoryOffersTheMazeFilesAndTheBuiltInMazes() {
        GameRepository repository = new GameConfig().gameRepository("mazes");

        assertTrue(repository.findMaze("catacomb-3").isPresent());
        assertTrue(repository.findMaze("sunken-library").isPresent());
        assertTrue(repository.findMaze("catacomb-1").isPresent());
        assertTrue(repository.findMaze("catacomb-2").isPresent());
    }

    @Test
    void aMissingMazeFolderStillGivesTheBuiltInMazes() {
        GameRepository repository = new GameConfig().gameRepository("no-such-folder");

        assertTrue(repository.findMaze("catacomb-1").isPresent());
    }
}
