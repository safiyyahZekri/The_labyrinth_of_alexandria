package com.alexu.cse223.labyrinth.domain.events;

import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;

public class HudProjector implements GameEventListener {
    private int lives;
    private Position position;
    private int turn;
    private int gemsCollected;
    private final String level;
    private final List<Position> exits;

    public HudProjector(int lives, Position position, String level, List<Position> exits) {
        this.lives = lives;
        this.position = position;
        this.level = level;
        this.exits = List.copyOf(exits);
    }

    @Override
    public void onEvent(GameEvent e) {
        throw new UnsupportedOperationException("TODO: implement HudProjector.onEvent()");
    }

    public double bearingToNearestExit() {
        throw new UnsupportedOperationException("TODO: implement HudProjector.bearingToNearestExit()");
    }

    public int getLives() { return lives; }
    public Position getPosition() { return position; }
    public int getTurn() { return turn; }
    public int getGemsCollected() { return gemsCollected; }
    public String getLevel() { return level; }
}