package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.events.EventPublisher;
import com.alexu.cse223.labyrinth.domain.events.GameEnded;
import com.alexu.cse223.labyrinth.domain.events.GameEvent;
import com.alexu.cse223.labyrinth.domain.events.GemCollected;
import com.alexu.cse223.labyrinth.domain.events.HeroMoved;
import com.alexu.cse223.labyrinth.domain.events.LifeLost;
import com.alexu.cse223.labyrinth.domain.events.Teleported;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.exceptions.IllegalMoveException;
import com.alexu.cse223.labyrinth.domain.model.Cell;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameSession;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.events.LifeLossCause;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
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
    private final InhabitantFactory factory;

    /**
     * Constructs a turn engine bound to a session, random source, and event publisher.
     *
     * @param session   active game session
     * @param random    deterministic or live random source
     * @param publisher event publisher for domain events
     * @param factory   creates the gems that spawn during the game; must not be {@code null}
     * @throws NullPointerException if {@code factory} is {@code null}
     */
    public GameEngine(GameSession session, RandomSource random, EventPublisher publisher, InhabitantFactory factory) {
        this.session = session;
        this.random = random;
        this.publisher = publisher;
        this.factory = Objects.requireNonNull(factory, "factory");
    }

    /**
     * Advances the game by one turn in the given direction: the hero moves, the effects of the
     * new cell are applied, enemies move, collisions are re-checked, a gem may spawn, and the
     * turn's events are published.
     *
     * <p>A rejected move changes nothing: the turn counter does not advance, no enemy moves,
     * and no event is published.
     *
     * @param d direction to move the hero
     * @return immutable list of domain events emitted during the turn
     * @throws GameFinishedException if the game is already won or lost, or is currently paused
     * @throws IllegalMoveException  if the target cell is a wall or lies outside the maze
     */
    public List<GameEvent> playTurn(Direction d) {
        requireAcceptingMoves();

        Maze maze = session.getMaze();
        Hero hero = session.getHero();
        Position currentPos = hero.getPosition();
        Position targetPos = currentPos.move(d);

        requireLegalTarget(maze, d, currentPos, targetPos);

        int upcomingTurn = session.nextTurn();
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

    private void requireAcceptingMoves() {
        switch (session.getStatus()) {
            case WON -> throw new GameFinishedException("The game has been won; no further moves are accepted");
            case LOST -> throw new GameFinishedException("The game has been lost; no further moves are accepted");
            case PAUSED -> throw new GameFinishedException("The game is paused; resume it before moving");
            default -> { /* IN_PROGRESS: moves are accepted */ }
        }
    }

    private void requireLegalTarget(Maze maze, Direction d, Position from, Position target) {
        if (!maze.isInside(target)) {
            throw new IllegalMoveException("Cannot move " + d + " from " + from
                    + ": " + target + " is outside the maze");
        }
        if (!maze.isWalkable(target)) {
            throw new IllegalMoveException("Cannot move " + d + " from " + from
                    + ": " + target + " is a wall");
        }
    }

    private void collectGemIfPresent(int turn, Hero hero, List<GameEvent> turnEvents) {
        Position heroPos = hero.getPosition();
        for (Gem gem : session.getGems()) {
            if (gem.getPosition().equals(heroPos)) {
                session.removeGem(gem);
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
            Position target = EnemyStepRule.resolve(currentEnemyPos, candidate, hero.getPosition(), maze, occupied);
            enemy.moveTo(target);
            occupied.add(target);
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
            session.addGem(factory.createGem(chosen));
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
        sendEnemiesHome();
        return false;
    }

    /**
     * After a life is lost, every enemy goes back to its starting cell, so each life starts the
     * chase afresh. Enemies cannot step onto the entrance and the hero must move every turn, so
     * without this, enemies waiting next to the entrance would take every remaining life.
     */
    private void sendEnemiesHome() {
        for (Enemy enemy : session.getEnemies()) {
            enemy.returnToStart();
        }
    }

    private void finalizeTurn(int turn, GameStatus resultingStatus, List<GameEvent> turnEvents) {
        if (resultingStatus == GameStatus.WON) {
            session.markWon();
            turnEvents.add(new GameEnded(turn, resultingStatus));
        } else if (resultingStatus == GameStatus.LOST) {
            session.markLost();
            turnEvents.add(new GameEnded(turn, resultingStatus));
        }
        for (GameEvent event : turnEvents) {
            publisher.publish(event);
        }
    }
}