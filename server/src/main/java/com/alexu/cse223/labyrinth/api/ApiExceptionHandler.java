package com.alexu.cse223.labyrinth.api;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.IllegalMoveException;

/**
 * Central place that turns exceptions thrown below the controllers into HTTP
 * error responses.
 *
 * <p>Every handler returns an {@link ErrorResponse} body with the status code,
 * the standard status text and the exception's own message, so the client
 * always receives errors in the same shape.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    /**
     * Handles a request for a game that does not exist.
     *
     * @param e the exception thrown by the facade
     * @return a 404 response describing the missing game
     */
    @ExceptionHandler(GameNotFoundException.class)
    public ResponseEntity<ErrorResponse> notFound(GameNotFoundException e) {
        ErrorResponse body = new ErrorResponse(404, "Not Found", e.getMessage());
        return ResponseEntity.status(404).body(body);
    }

    /**
     * Handles a move that the rules do not allow, such as walking into a wall.
     *
     * @param e the exception thrown by the engine
     * @return a 400 response describing the illegal move
     */
    @ExceptionHandler(IllegalMoveException.class)
    public ResponseEntity<ErrorResponse> illegalMove(IllegalMoveException e) {
        ErrorResponse body = new ErrorResponse(400, "Bad Request", e.getMessage());
        return ResponseEntity.status(400).body(body);
    }

    /**
     * Handles a move sent to a game that is already over or paused.
     *
     * @param e the exception thrown by the engine
     * @return a 409 response because the request conflicts with the game's state
     */
    @ExceptionHandler(GameFinishedException.class)
    public ResponseEntity<ErrorResponse> gameFinished(GameFinishedException e) {
        ErrorResponse body = new ErrorResponse(409, "Conflict", e.getMessage());
        return ResponseEntity.status(409).body(body);
    }

    /**
     * Handles invalid input when starting a game, such as a blank player name or
     * an unknown level.
     *
     * @param e the exception thrown by the facade
     * @return a 400 response describing what was wrong with the input
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> badArgument(IllegalArgumentException e) {
        ErrorResponse body = new ErrorResponse(400, "Bad Request", e.getMessage());
        return ResponseEntity.status(400).body(body);
    }

    /**
     * Handles a request for a maze that does not exist.
     *
     * @param e the exception thrown when the maze is looked up
     * @return a 404 response describing the missing maze
     */
    @ExceptionHandler(MazeNotFoundException.class)
    public ResponseEntity<ErrorResponse> mazeNotFound(MazeNotFoundException e) {
        ErrorResponse body = new ErrorResponse(404, "Not Found", e.getMessage());
        return ResponseEntity.status(404).body(body);
    }
}