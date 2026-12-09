package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.alexu.cse223.labyrinth.domain.creation.HardCodedMazes;
import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeLayoutDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import com.alexu.cse223.labyrinth.repository.LiveGame;

/**
 * Covers the facade's maze-layout call and the maze id carried by every game state. Uses plain
 * fakes and the built-in mazes, so no mocking is involved.
 */
class GameFacadeMazeLayoutTest {

    private static final String MAZE_ID = HardCodedMazes.CATACOMB_1;

    private final Map<String, LiveGame> store = new HashMap<>();
    private GameFacade facade;

    @BeforeEach
    void setUp() {
        GameRepository repository = new GameRepository() {
            @Override public void save(LiveGame g) { store.put(g.session().getId(), g); }
            @Override public Optional<LiveGame> findById(String id) { return Optional.ofNullable(store.get(id)); }
            @Override public void delete(String id) { store.remove(id); }
            @Override public Optional<Maze> findMaze(String id) {
                return HardCodedMazes.availableIds().contains(id)
                        ? Optional.of(HardCodedMazes.load(id)) : Optional.empty();
            }
            @Override public List<Maze> allMazes() {
                return HardCodedMazes.availableIds().stream().map(HardCodedMazes::load).toList();
            }
        };
        InhabitantFactory factory = new InhabitantFactory() {
            @Override public Enemy createEnemy(Position p) { return new Enemy(p); }
            @Override public Gem createGem(Position p) { return new Gem(p); }
        };
        facade = new GameFacade(repository, new StrategyRegistry(), factory);
    }

    @Test
    void getMazeLayoutDescribesTheRequestedMaze() {
        Maze maze = HardCodedMazes.load(MAZE_ID);

        MazeLayoutDto layout = facade.getMazeLayout(MAZE_ID);

        assertEquals(MAZE_ID, layout.id());
        assertEquals(maze.getWidth(), layout.width());
        assertEquals(maze.getHeight(), layout.height());
        assertEquals(maze.getHeight(), layout.cells().size());
    }

    @Test
    void getMazeLayoutOfAnUnknownMazeIsMazeNotFound() {
        assertThrows(MazeNotFoundException.class, () -> facade.getMazeLayout("no-such-maze"));
    }

    @Test
    void getMazeLayoutWithoutAnIdIsAnIllegalArgument() {
        assertThrows(IllegalArgumentException.class, () -> facade.getMazeLayout(null));
        assertThrows(IllegalArgumentException.class, () -> facade.getMazeLayout("   "));
    }

    @Test
    void startGameStateNamesTheMazeTheGameIsPlayedOn() {
        GameStateDto state = facade.startGame("Adham", MAZE_ID, "EASY", 1L);

        assertEquals(MAZE_ID, state.mazeId());
    }

    @Test
    void everyLaterStateOfTheGameNamesTheSameMaze() {
        String id = facade.startGame("Adham", MAZE_ID, "EASY", 1L).gameId();

        assertEquals(MAZE_ID, facade.getGame(id).mazeId());
        assertEquals(MAZE_ID, facade.move(id, firstLegalDirection(id)).mazeId());
        assertEquals(MAZE_ID, facade.restart(id).mazeId());
    }

    /** The first direction from the hero's cell that leads onto a walkable cell. */
    private Direction firstLegalDirection(String gameId) {
        LiveGame live = store.get(gameId);
        Position hero = live.session().getHero().getPosition();
        for (Direction d : Direction.values()) {
            if (live.session().getMaze().isWalkable(hero.move(d))) {
                return d;
            }
        }
        throw new IllegalStateException("the hero is boxed in");
    }
}
