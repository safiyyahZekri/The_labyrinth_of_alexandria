package com.alexu.cse223.labyrinth.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;

/**
 * REST entry point for playing a game.
 *
 * <p>Each method only receives the request and hands it to {@link GameFacade},
 * which does the real work. Errors thrown below are turned into HTTP responses
 * by {@link ApiExceptionHandler}.
 */
@RestController
@RequestMapping("/api/games")
public class GameController {

    private final GameFacade facade;

    /**
     * Creates the controller.
     *
     * @param facade the facade that runs the game operations
     */
    public GameController(GameFacade facade) {
        this.facade = facade;
    }

    /**
     * Starts a new game on the chosen maze and level. Without a seed the server picks one, so
     * every game differs; with a seed the game replays identically.
     *
     * @param r the player name, maze id, level and optional seed
     * @return the initial state of the new game, with status 201
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GameStateDto startGame(@RequestBody StartGameRequest r) {
        return facade.startGame(r.playerName(), r.mazeId(), r.level(), r.seed());
    }

    /**
     * Returns the current state of a game.
     *
     * @param id the game id
     * @return the current state of the game
     */
    @GetMapping("/{id}")
    public GameStateDto getGame(@PathVariable String id) {
        return facade.getGame(id);
    }

    /**
     * Plays one turn by moving the hero in the requested direction.
     *
     * @param id the game id
     * @param r  the direction to move
     * @return the state of the game after the turn
     */
    @PostMapping("/{id}/move")
    public GameStateDto move(@PathVariable String id, @RequestBody MoveRequest r) {
        return facade.move(id, r.direction());
    }

    /**
     * Returns the heads-up display data of a game.
     *
     * @param id the game id
     * @return the HUD values (lives, position, turn, gems, bearing to the exit)
     */
    @GetMapping("/{id}/hud")
    public HudDto getHud(@PathVariable String id) {
        return facade.getHud(id);
    }

    /**
     * Restarts a game from its beginning.
     *
     * @param id the game id
     * @return the state of the restarted game
     */
    @PostMapping("/{id}/restart")
    public GameStateDto restart(@PathVariable String id) {
        return facade.restart(id);
    }

    /**
     * Pauses a game, which stops the clock and rejects moves.
     *
     * @param id the game id
     * @return the state of the paused game
     */
    @PostMapping("/{id}/pause")
    public GameStateDto pause(@PathVariable String id) {
        return facade.pause(id);
    }

    /**
     * Resumes a paused game.
     *
     * @param id the game id
     * @return the state of the resumed game
     */
    @PostMapping("/{id}/resume")
    public GameStateDto resume(@PathVariable String id) {
        return facade.resume(id);
    }

    /**
     * Deletes a game, finished or not; afterwards every request for this id gets 404.
     *
     * @param id the game id
     * @return an empty response with status 204
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteGame(@PathVariable String id) {
        facade.deleteGame(id);
        return ResponseEntity.status(204).build();
    }
}