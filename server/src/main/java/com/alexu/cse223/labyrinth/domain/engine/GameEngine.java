package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEnded;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.GemCollected;
import com.alexu.cse223.labyrinth.domain.events.HeroMoved;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.events.Teleported;
import com.alexu.cse223.labyrinth.domain.model.Cell;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.LifeLossCause;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * Executes single turns of a {@link GameSession}, resolving movement, hazards, enemies, gems, and events.
 */
public class GameEngine {
    private static final double GEM_SPAWN_PROBABILITY = 0.15;
    private static final int MAX_ACTIVE_GEMS = 3;

    private final GameSession session;
    private final RandomSource random;
    private final EventPublisher publisher;

    /**
     * Constructs a turn engine bound to a session, random source, and event publisher.
     *
     * @param session   active game session
     * @param random    deterministic or live random source
     * @param publisher event publisher for domain events
     */
    public GameEngine(GameSession session, RandomSource random, EventPublisher publisher) {
        this.session = session;
        this.random = random;
        this.publisher = publisher;
    }

    /**
     * Advances the game by one turn in the given direction when in progress.
     * Rejects moves with no state change or events while paused or finished.
     *
     * @param d direction to move the hero
     * @return immutable list of domain events emitted during the turn
     */
    public List<GameEvent> playTurn(Direction d) {
        if (session.isFinished() || session.getStatus() == GameStatus.PAUSED) {
            return List.of();
        }

        Maze maze = session.getMaze();
        Hero hero = session.getHero();
        Position currentPos = hero.getPosition();
        Position targetPos = currentPos.move(d);

        if (!maze.isInside(targetPos) || !maze.isWalkable(targetPos)) {
            return List.of();
        }

        int upcomingTurn = session.getTurnNumber() + 1;
        List<GameEvent> turnEvents = new ArrayList<>();

        hero.moveTo(targetPos);
        turnEvents.add(new HeroMoved(upcomingTurn, currentPos, targetPos));

        Cell targetCell = maze.cellAt(targetPos);
        CellType type = targetCell.type();

        if (type == CellType.EXIT) {
            finalizeTurn(upcomingTurn, GameStatus.WON, turnEvents);
            return List.copyOf(turnEvents);
        }

        if (type == CellType.WELL) {
            if (handleLifeLoss(upcomingTurn, LifeLossCause.WELL, maze, hero, turnEvents)) {
                return List.copyOf(turnEvents);
            }
        } else if (type == CellType.LOOPHOLE) {
            Position partner = maze.partnerOf(targetPos);
            if (partner != null) {
                Position beforeTeleport = hero.getPosition();
                hero.moveTo(partner);
                turnEvents.add(new Teleported(upcomingTurn, beforeTeleport, partner));
            }
        }

        collectGemIfPresent(upcomingTurn, hero, turnEvents);

        if (isEnemyAt(hero.getPosition())) {
            if (handleLifeLoss(upcomingTurn, LifeLossCause.ENEMY, maze, hero, turnEvents)) {
                return List.copyOf(turnEvents);
            }
        }

        moveEnemies(maze, hero);

        if (isEnemyAt(hero.getPosition())) {
            if (handleLifeLoss(upcomingTurn, LifeLossCause.ENEMY, maze, hero, turnEvents)) {
                return List.copyOf(turnEvents);
            }
        }

        trySpawnGem(maze, hero);

        finalizeTurn(upcomingTurn, GameStatus.IN_PROGRESS, turnEvents);
        return List.copyOf(turnEvents);
    }

    private void collectGemIfPresent(int turn, Hero hero, List<GameEvent> turnEvents) {
        Position heroPos = hero.getPosition();
        Iterator<Gem> iterator = session.getGems().iterator();
        while (iterator.hasNext()) {
            Gem gem = iterator.next();
            if (gem.getPosition().equals(heroPos)) {
                iterator.remove();
                hero.incrementGemsCollected();
                hero.gainLife();
                turnEvents.add(new GemCollected(turn, heroPos, hero.getLives()));
                break;
            }
        }
    }

    private boolean isEnemyAt(Position pos) {
        for (Enemy enemy : session.getEnemies()) {
            if (enemy.getPosition().equals(pos)) {
                return true;
            }
        }
        return false;
    }

    private void moveEnemies(Maze maze, Hero hero) {
        Set<Position> occupied = new HashSet<>();
        for (Enemy enemy : session.getEnemies()) {
            occupied.add(enemy.getPosition());
        }

        for (Enemy enemy : session.getEnemies()) {
            Position currentEnemyPos = enemy.getPosition();
            occupied.remove(currentEnemyPos);

            Position candidate = session.getStrategy().nextMove(enemy, hero.getPosition(), maze, random);
            if (candidate != null
                    && maze.isInside(candidate)
                    && maze.isWalkable(candidate)
                    && maze.cellAt(candidate).type() != CellType.WELL
                    && maze.cellAt(candidate).type() != CellType.LOOPHOLE
                    && !occupied.contains(candidate)) {
                enemy.moveTo(candidate);
                occupied.add(candidate);
            } else {
                occupied.add(currentEnemyPos);
            }
        }
    }

    private void trySpawnGem(Maze maze, Hero hero) {
        if (session.getGems().size() >= MAX_ACTIVE_GEMS) {
            return;
        }
        if (random.nextDouble() >= GEM_SPAWN_PROBABILITY) {
            return;
        }

        List<Position> candidates = new ArrayList<>();
        for (int y = 0; y < maze.getHeight(); y++) {
            for (int x = 0; x < maze.getWidth(); x++) {
                Position p = new Position(x, y);
                CellType cellType = maze.cellAt(p).type();
                if ((cellType == CellType.FLOOR || cellType == CellType.ENTRANCE)
                        && !p.equals(hero.getPosition())
                        && !isEnemyAt(p)
                        && !hasGemAt(p)) {
                    candidates.add(p);
                }
            }
        }

        if (!candidates.isEmpty()) {
            Position chosen = candidates.get(random.nextInt(candidates.size()));
            session.getGems().add(new Gem(chosen));
        }
    }

    private boolean hasGemAt(Position pos) {
        for (Gem gem : session.getGems()) {
            if (gem.getPosition().equals(pos)) {
                return true;
            }
        }
        return false;
    }

    private boolean handleLifeLoss(int turn, LifeLossCause cause, Maze maze,
                                   Hero hero, List<GameEvent> turnEvents) {
        hero.loseLife();
        turnEvents.add(new LifeLost(turn, cause, hero.getLives()));

        if (!hero.isAlive()) {
            finalizeTurn(turn, GameStatus.LOST, turnEvents);
            return true;
        }

        Position beforeRespawn = hero.getPosition();
        Position entrance = maze.getEntrance();
        hero.moveTo(entrance);
        turnEvents.add(new HeroMoved(turn, beforeRespawn, entrance));
        return false;
    }

    private void finalizeTurn(int turn, GameStatus resultingStatus, List<GameEvent> turnEvents) {
        session.setTurnNumber(turn);
        session.setStatus(resultingStatus);
        if (resultingStatus == GameStatus.WON || resultingStatus == GameStatus.LOST) {
            turnEvents.add(new GameEnded(turn, resultingStatus));
        }
        for (GameEvent event : turnEvents) {
            publisher.publish(event);
        }
    }
}