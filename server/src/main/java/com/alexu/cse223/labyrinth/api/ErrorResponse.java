package com.alexu.cse223.labyrinth.api;

/**
 * The body of every error the API returns, so clients always receive errors in the same shape.
 * {@link ApiExceptionHandler} builds it.
 *
 * @param status  the HTTP status code, such as 404
 * @param error   the standard text for that status code, such as {@code "Not Found"}
 * @param message a description of what went wrong; for most errors this is the exception's own
 *                message
 */
public record ErrorResponse(
        int status,
        String error,
        String message
) {}