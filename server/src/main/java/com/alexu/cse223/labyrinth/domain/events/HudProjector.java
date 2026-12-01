package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;
import java.util.Objects;

/**
 * Observer that keeps the numbers the HUD displays (lives, position, turn, gems, level) and the
 * compass bearing to the nearest exit, purely by listening to {@link GameEvent}s.
 *
 * <p>This is the "HUD projector" of the Observer pattern: the game engine publishes events and
 * never knows this class exists, and the HUD is <em>never</em> read from the domain by polling.
 * The projector starts from the hero's initial state and mirrors every later change from the
 * events it receives:
 * <ul>
 *   <li>{@link HeroMoved}: new position</li>
 *   <li>{@link Teleported}: new position</li>
 *   <li>{@link LifeLost}: remaining lives</li>
 *   <li>{@link GemCollected}: one more gem and the updated lives</li>
 *   <li>{@link GameEnded}: no HUD value changes</li>
 * </ul>
 * Every event also updates the turn number. The projector holds no game rules; it trusts the
 * engine's events.
 *
 * <p>Instances are not thread-safe.
 */
public class HudProjector implements GameEventListener {

    private int lives;
    private Position position;
    private int turn;
    private int gemsCollected;
    private final String level;
    private final List<Position> exits;

    /**
     * Creates a projector showing the state of a game that has just started: turn 0 and no gems.
     *
     * @param lives    the hero's starting lives; must not be negative
     * @param position the hero's starting position, normally the maze entrance; not {@code null}
     * @param level    the level name to display, such as {@code "EASY"}; not {@code null}
     * @param exits    the exit positions of the maze, used for the compass; not {@code null} and
     *                 not empty. The list is copied
     * @throws NullPointerException     if {@code position}, {@code level} or {@code exits} is
     *                                  {@code null}
     * @throws IllegalArgumentException if {@code lives} is negative or {@code exits} is empty
     */
    public HudProjector(int lives, Position position, String level, List<Position> exits) {
        if (lives < 0) {
            throw new IllegalArgumentException("lives must not be negative, but was " + lives);
        }
        this.lives = lives;
        this.position = Objects.requireNonNull(position, "position");
        this.level = Objects.requireNonNull(level, "level");
        this.exits = List.copyOf(Objects.requireNonNull(exits, "exits"));
        if (this.exits.isEmpty()) {
            throw new IllegalArgumentException("a maze has at least one exit, but exits is empty");
        }
    }

    /**
     * Applies one event to the HUD state. The turn number is always taken from the event; the
     * other values change only for the event types listed in the class description, and any
     * other event is ignored apart from its turn number.
     *
     * @param e the event that just happened; must not be {@code null}
     * @throws NullPointerException if {@code e} is {@code null}
     */
    @Override
    public void onEvent(GameEvent e) {
        Objects.requireNonNull(e, "e");
        turn = e.getTurnNumber();
        switch (e) {
            case HeroMoved moved -> position = moved.getTo();
            case Teleported teleported -> position = teleported.getTo();
            case LifeLost lost -> lives = lost.getLivesLeft();
            case GemCollected collected -> {
                gemsCollected++;
                lives = collected.getLives();
            }
            default -> { /* GameEnded and unknown events change only the turn number */ }
        }
    }

    /**
     * Computes the compass bearing from the hero to the nearest exit, as a straight line that
     * ignores walls. "Nearest" is the smallest straight-line distance; on a tie the exit listed
     * first wins.
     *
     * <p>The bearing is in degrees clockwise from north, where north is up the screen (towards
     * smaller {@code y}): 0 = north, 90 = east, 180 = south, 270 = west. The HUD can rotate its
     * arrow by this angle. If the hero already stands on the exit the result is 0.
     *
     * @return the bearing in degrees, in the range [0, 360)
     */
    public double bearingToNearestExit() {
        Position target = nearestExit();
        int dx = target.x() - position.x();
        int dy = target.y() - position.y();
        double degrees = Math.toDegrees(Math.atan2(dx, -dy));
        return degrees < 0 ? degrees + 360.0 : degrees;
    }

    private Position nearestExit() {
        Position nearest = exits.get(0);
        long nearestDistance = squaredDistanceToHero(nearest);
        for (Position exit : exits) {
            long distance = squaredDistanceToHero(exit);
            if (distance < nearestDistance) {
                nearest = exit;
                nearestDistance = distance;
            }
        }
        return nearest;
    }

    /** Squared distance is enough for comparing and avoids a square root. */
    private long squaredDistanceToHero(Position p) {
        long dx = p.x() - position.x();
        long dy = p.y() - position.y();
        return dx * dx + dy * dy;
    }

    /**
     * Returns the lives the HUD currently shows.
     *
     * @return the hero's lives as last reported by an event, {@code >= 0}
     */
    public int getLives() {
        return lives;
    }

    /**
     * Returns the hero position the HUD currently shows.
     *
     * @return the position as last reported by an event; never {@code null}
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Returns the number of the latest turn the HUD has been told about.
     *
     * @return the turn of the most recent event, or 0 if no event has arrived yet
     */
    public int getTurn() {
        return turn;
    }

    /**
     * Returns how many gems the hero has collected so far.
     *
     * @return the count of {@link GemCollected} events received, {@code >= 0}
     */
    public int getGemsCollected() {
        return gemsCollected;
    }

    /**
     * Returns the level name shown on the HUD.
     *
     * @return the level given at creation; never {@code null}
     */
    public String getLevel() {
        return level;
    }
}