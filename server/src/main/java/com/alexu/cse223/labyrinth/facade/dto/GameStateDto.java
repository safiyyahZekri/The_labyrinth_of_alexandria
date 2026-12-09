package com.alexu.cse223.labyrinth.facade.dto;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import java.util.List;

/**
 * A snapshot of a game as the API returns it. The facade builds one after every call that
 * starts, changes or reads a game.
 *
 * @param gameId     the id of the game
 * @param mazeId     the id of the maze the game is played on, so a client can fetch its layout
 * @param playerName the name of the player who started the game; may be {@code null} if the
 *                   facade has no record of it
 * @param level      the level name, such as {@code "EASY"}
 * @param status     whether the game is in progress, paused, won or lost
 * @param turn       the number of turns played so far; 0 for a new or restarted game
 * @param hero       the hero's current position
 * @param lives      the hero's remaining lives
 * @param gemsCollected the number of gems the hero has picked up in this game
 * @param elapsedMillis the time spent playing, in milliseconds; it stops while the game is
 *                   paused and once it is won or lost, and it is 0 for a new or restarted game
 * @param enemies    the current position of each enemy; empty if there are none
 * @param gems       the position of each gem still on the maze; empty if there are none
 * @param events     the events produced by the turn that has just been played; empty for
 *                   calls that do not play a turn, such as getting, pausing or restarting
 */
public record GameStateDto(
        String gameId,
        String mazeId,
        String playerName,
        String level,
        GameStatus status,
        int turn,
        Position hero,
        int lives,
        int gemsCollected,
        long elapsedMillis,
        List<Position> enemies,
        List<Position> gems,
        List<GameEvent> events
) {}
