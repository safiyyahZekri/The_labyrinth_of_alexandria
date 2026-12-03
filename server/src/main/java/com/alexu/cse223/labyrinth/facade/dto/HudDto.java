package com.alexu.cse223.labyrinth.facade.dto;
import com.alexu.cse223.labyrinth.domain.model.Position;

/**
 * What the heads-up display shows for a game. The facade fills it from the events the HUD
 * projector has received, not from the domain model.
 *
 * @param lives          the hero's remaining lives
 * @param position       the hero's current position
 * @param turn           the number of turns played so far
 * @param bearingDegrees the compass bearing from the hero to the nearest exit, in degrees
 *                       clockwise from north (0 = north, 90 = east, 180 = south, 270 = west),
 *                       in the range [0, 360); the straight-line direction, ignoring walls
 * @param gemsCollected  the number of gems the hero has collected so far
 * @param level          the level name, such as {@code "EASY"}
 */
public record HudDto(
        int lives,
        Position position,
        int turn,
        double bearingDegrees,
        int gemsCollected,
        String level
) {}