package com.alexu.cse223.labyrinth.api;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.facade.dto.MazeLayoutDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;

/**
 * REST entry point for browsing the mazes a player can choose from.
 *
 * <p>The method only hands the request to {@link GameFacade}, which does the
 * real work.
 */
@RestController
@RequestMapping("/api/mazes")
public class MazeController {

    private final GameFacade facade;

    /**
     * Creates the controller.
     *
     * @param facade the facade used to list the available mazes
     */
    public MazeController(GameFacade facade) {
        this.facade = facade;
    }

    /**
     * Returns a summary of every available maze.
     *
     * @return the id and size of each maze
     */
    @GetMapping
    public List<MazeSummaryDto> listMazes() {
        return facade.listMazes();
    }

    /**
     * Returns the layout of one maze, so the client can draw the board.
     *
     * @param id the maze id, as listed by {@link #listMazes()}
     * @return the maze's size and the terrain of every cell
     */
    @GetMapping("/{id}")
    public MazeLayoutDto getMaze(@PathVariable String id) {
        return facade.getMazeLayout(id);
    }
}