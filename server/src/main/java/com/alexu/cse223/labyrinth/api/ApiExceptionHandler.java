package com.alexu.cse223.labyrinth.api;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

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
     * Creates the handler. Spring creates the one instance and calls it for every exception a
     * controller lets through; it holds no state.
     */
    public ApiExceptionHandler() {
        // nothing to set up
    }

    /**
     * Handles a request to a URL that no endpoint serves.
     *
     * @param e the exception thrown when no handler matches the URL
     * @return a 404 response in the standard error shape
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErrorResponse> noEndpoint(NoResourceFoundException e) {
        ErrorResponse body = new ErrorResponse(404, "Not Found", "No such endpoint");
        return ResponseEntity.status(404).body(body);
    }

    /**
     * Handles a request that uses an HTTP method the endpoint does not support.
     *
     * @param e the exception thrown when the method does not match
     * @return a 405 response in the standard error shape
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> wrongMethod(HttpRequestMethodNotSupportedException e) {
        ErrorResponse body = new ErrorResponse(405, "Method Not Allowed", "HTTP method not supported here");
        return ResponseEntity.status(405).body(body);
    }


    /**
     * Handles a request body that is not valid JSON or contains an unknown value,
     * such as a direction that does not exist.
     *
     * @param e the exception thrown while reading the request body
     * @return a 400 response in the standard error shape
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> unreadableBody(HttpMessageNotReadableException e) {
        ErrorResponse body = new ErrorResponse(400, "Bad Request",
                "Malformed request body or invalid value");
        return ResponseEntity.status(400).body(body);
    }

    /**
     * Handles a {@code null} that reached the domain. Missing user input (a move without a
     * direction, a start request without a maze id, ...) is already rejected by the facade with
     * an {@link IllegalArgumentException} (400). A {@link NullPointerException} from
     * {@code Objects.requireNonNull} inside the domain therefore means a bug in the server, not a
     * bad request, so it is answered with 500. The message stays generic, so no internal details
     * reach the client.
     *
     * @param e the exception thrown by a null check inside the server
     * @return a 500 response in the standard error shape
     */
    @ExceptionHandler(NullPointerException.class)
    public ResponseEntity<ErrorResponse> serverBug(NullPointerException e) {
        ErrorResponse body = new ErrorResponse(500, "Internal Server Error", "Unexpected server error");
        return ResponseEntity.status(500).body(body);
    }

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