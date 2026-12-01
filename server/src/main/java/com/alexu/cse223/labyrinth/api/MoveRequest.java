package com.alexu.cse223.labyrinth.api;
import com.alexu.cse223.labyrinth.domain.model.Direction;

/**
 * The request body for playing one turn, sent to {@code POST /api/games/{id}/move}.
 *
 * @param direction the direction to move the hero; a value that is not a {@link Direction}
 *                  makes the request fail with a 400 response
 */
public record MoveRequest(
        Direction direction
) {}