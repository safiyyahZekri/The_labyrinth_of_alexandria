package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.engine.EnemyStepRule;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.strategy.EnemyMovementStrategy;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Accepts a start only if a player who plays perfectly, and is willing to wait, can win it for
 * certain. Used for HARD, where two enemies as fast as the hero can otherwise trap them.
 *
 * <p>It plays the game in advance: a position is the hero's cell plus every enemy's cell. From
 * each position it tries the hero's four moves and works out how the enemies answer, with the
 * level's own strategy and the engine's {@link EnemyStepRule}. When the strategy draws a random
 * number (HARD does that only when it cannot reach the hero, and then wanders), every possible
 * draw is tried. It then works backwards from the exits and finds the positions from which the
 * hero can reach an exit with certainty: never caught, whatever the random draws turn out to be,
 * possibly after waiting for a wandering enemy to move away.
 *
 * <p>This answers the question for the whole game, not only for the first life: when the hero
 * loses a life, the hero goes back to the entrance and every enemy to its start cell (see
 * GameEngine), so every life begins from this same position.
 *
 * <p>Left out on purpose: gems (they only add lives) and wells (stepping into one only costs a
 * life). A start whose search passes {@code maxPositions} positions, or with more than
 * {@value #MAX_ENEMIES} enemies, is accepted without an answer, so a game always starts.
 */
public final class WinnableStartCheck implements StartCheck {

    /** More positions than any shipped maze needs (the largest needs about 45,000). */
    public static final int DEFAULT_MAX_POSITIONS = 300_000;

    /** A position is packed into one long, 11 bits per cell (mazes have at most 40 x 40 = 1600 cells). */
    private static final int BITS_PER_CELL = 11;
    /** The hero plus this many enemies fit in a long; more enemies are not checked. */
    static final int MAX_ENEMIES = 4;

    private static final int WON = -1;
    private static final int CAUGHT = -2;

    private final EnemyMovementStrategy strategy;
    private final int maxPositions;

    /**
     * Creates a check for the given enemy strategy.
     *
     * @param strategy the strategy the enemies of the game will use; must not be {@code null}
     *                 and may draw random numbers only with {@link RandomSource#nextInt(int)}
     * @throws NullPointerException if {@code strategy} is {@code null}
     */
    public WinnableStartCheck(EnemyMovementStrategy strategy) {
        this(strategy, DEFAULT_MAX_POSITIONS);
    }

    WinnableStartCheck(EnemyMovementStrategy strategy, int maxPositions) {
        this.strategy = Objects.requireNonNull(strategy, "strategy");
        this.maxPositions = maxPositions;
    }

    /**
     * {@inheritDoc}
     *
     * @throws NullPointerException if {@code maze} or {@code enemyStarts} is {@code null}
     * @throws UnsupportedOperationException if the strategy draws with {@code nextDouble}
     */
    @Override
    public boolean accepts(Maze maze, List<Position> enemyStarts) {
        Objects.requireNonNull(maze, "maze");
        Objects.requireNonNull(enemyStarts, "enemyStarts");
        if (enemyStarts.size() > MAX_ENEMIES) {
            return true; // far too many positions to search: let the game start
        }
        return new Search(maze).winnable(maze.getEntrance(), enemyStarts);
    }

    /** What one hero move can lead to: a win, a catch, or the hero's and enemies' new cells. */
    record Outcome(boolean won, boolean caught, Position hero, List<Position> enemies) {
        static final Outcome WIN = new Outcome(true, false, null, List.of());
        static final Outcome CATCH = new Outcome(false, true, null, List.of());
    }

    /**
     * Every way one turn can end when the hero moves in direction {@code d}, in the engine's order:
     * the hero steps (an exit wins, a loophole carries them to its partner), an enemy on the hero's
     * cell catches them, then the enemies move one after another, and one that reaches the hero
     * catches them. An empty list means the move is not worth making: a wall, the maze's edge or a
     * well.
     */
    List<Outcome> outcomes(Maze maze, Position hero, List<Position> enemies, Direction d) {
        return outcomes(maze, hero, enemies, d, new HashMap<>());
    }

    private List<Outcome> outcomes(Maze maze, Position hero, List<Position> enemies, Direction d,
                                   Map<Long, List<Position>> proposalCache) {
        Position step = hero.move(d);
        if (!maze.isInside(step) || !maze.isWalkable(step)) {
            return List.of();
        }
        CellType type = maze.cellAt(step).type();
        if (type == CellType.WELL) {
            return List.of();
        }
        if (type == CellType.EXIT) {
            return List.of(Outcome.WIN);
        }
        Position landed = type == CellType.LOOPHOLE && maze.partnerOf(step) != null ? maze.partnerOf(step) : step;
        if (enemies.contains(landed)) {
            return List.of(Outcome.CATCH);
        }
        Set<List<Position>> afterEnemies = new LinkedHashSet<>();
        moveEnemies(maze, landed, new ArrayList<>(enemies), 0, afterEnemies, proposalCache);
        List<Outcome> result = new ArrayList<>(afterEnemies.size());
        for (List<Position> after : afterEnemies) {
            result.add(after.contains(landed) ? Outcome.CATCH : new Outcome(false, false, landed, after));
        }
        return result;
    }

    /** The engine's enemy phase, enemy by enemy, branching on every random draw of the strategy. */
    private void moveEnemies(Maze maze, Position hero, List<Position> cells, int index, Set<List<Position>> out,
                             Map<Long, List<Position>> proposalCache) {
        if (index == cells.size()) {
            out.add(List.copyOf(cells));
            return;
        }
        Position current = cells.get(index);
        Set<Position> others = new HashSet<>(cells);
        others.remove(current);
        Set<Position> targets = new LinkedHashSet<>();
        long key = ((long) cellIndex(maze, current) << 32) | cellIndex(maze, hero);
        List<Position> proposed = proposalCache.computeIfAbsent(key, k -> proposals(maze, current, hero));
        for (Position proposal : proposed) {
            targets.add(EnemyStepRule.resolve(current, proposal, hero, maze, others));
        }
        for (Position target : targets) {
            List<Position> next = new ArrayList<>(cells);
            next.set(index, target);
            moveEnemies(maze, hero, next, index + 1, out, proposalCache);
        }
    }

    private static int cellIndex(Maze maze, Position p) {
        return p.y() * maze.getWidth() + p.x();
    }

    /**
     * Every step the strategy may propose for an enemy on {@code cell}: one per sequence of random
     * draws. The answer depends only on the enemy's cell and the hero's cell, so a search asks once
     * per pair and remembers it (the strategies keep no state between moves).
     */
    private List<Position> proposals(Maze maze, Position cell, Position hero) {
        Set<Position> found = new LinkedHashSet<>();
        Deque<List<Integer>> scripts = new ArrayDeque<>();
        scripts.push(List.of());
        while (!scripts.isEmpty()) {
            List<Integer> script = scripts.pop();
            ScriptedRandom random = new ScriptedRandom(script);
            found.add(strategy.nextMove(new Enemy(cell), hero, maze, random));
            // Draws past the script returned 0; queue every other value they could have had.
            for (int k = script.size(); k < random.bounds.size(); k++) {
                for (int value = 1; value < random.bounds.get(k); value++) {
                    List<Integer> other = new ArrayList<>(script);
                    while (other.size() < k) {
                        other.add(0);
                    }
                    other.add(value);
                    scripts.push(other);
                }
            }
        }
        return new ArrayList<>(found);
    }

    /** Answers {@code nextInt} from a script (0 after its end) and remembers every bound asked for. */
    private static final class ScriptedRandom implements RandomSource {
        private final List<Integer> script;
        private final List<Integer> bounds = new ArrayList<>();

        ScriptedRandom(List<Integer> script) {
            this.script = script;
        }

        @Override
        public int nextInt(int bound) {
            int i = bounds.size();
            bounds.add(bound);
            return i < script.size() ? script.get(i) : 0;
        }

        @Override
        public double nextDouble() {
            throw new UnsupportedOperationException("WinnableStartCheck supports strategies that draw with nextInt only");
        }
    }

    /** One search: every position reachable from the start, then the backward solve. */
    private final class Search {
        private final Maze maze;
        private final Map<Long, Integer> ids = new HashMap<>();
        private final Map<Long, List<Position>> proposalCache = new HashMap<>();
        private final List<Long> positions = new ArrayList<>();
        /** For each position, for each useful hero move, the ids of its outcomes (or WON / CAUGHT). */
        private final List<List<int[]>> moves = new ArrayList<>();

        private int cellCount;

        Search(Maze maze) {
            this.maze = maze;
        }

        boolean winnable(Position hero, List<Position> enemies) {
            List<Position> start = new ArrayList<>();
            start.add(hero);
            start.addAll(enemies);
            cellCount = start.size();
            int first = id(pack(start));
            for (int p = 0; p < positions.size(); p++) {        // positions grows while we explore
                if (positions.size() > maxPositions) {
                    return true;                                 // too large to decide: let the game start
                }
                moves.add(expand(positions.get(p)));
            }
            return certainWin(first);
        }

        private long pack(List<Position> cells) {
            long key = 0;
            for (int i = 0; i < cells.size(); i++) {
                key |= (long) cellIndex(maze, cells.get(i)) << (BITS_PER_CELL * i);
            }
            return key;
        }

        private List<Position> unpack(long key, int count) {
            List<Position> cells = new ArrayList<>(count);
            int width = maze.getWidth();
            for (int i = 0; i < count; i++) {
                int index = (int) ((key >>> (BITS_PER_CELL * i)) & ((1 << BITS_PER_CELL) - 1));
                cells.add(new Position(index % width, index / width));
            }
            return cells;
        }

        private int id(long position) {
            Integer known = ids.get(position);
            if (known != null) {
                return known;
            }
            ids.put(position, positions.size());
            positions.add(position);
            return positions.size() - 1;
        }

        private List<int[]> expand(long key) {
            List<Position> position = unpack(key, cellCount);
            Position hero = position.get(0);
            List<Position> enemies = position.subList(1, position.size());
            List<int[]> result = new ArrayList<>(4);
            for (Direction d : Direction.values()) {
                List<Outcome> outcomes = outcomes(maze, hero, enemies, d, proposalCache);
                if (outcomes.isEmpty()) {
                    continue;
                }
                int[] ids = new int[outcomes.size()];
                for (int i = 0; i < ids.length; i++) {
                    Outcome o = outcomes.get(i);
                    if (o.won()) {
                        ids[i] = WON;
                    } else if (o.caught()) {
                        ids[i] = CAUGHT;
                    } else {
                        List<Position> next = new ArrayList<>();
                        next.add(o.hero());
                        next.addAll(o.enemies());
                        ids[i] = id(pack(next));
                    }
                }
                result.add(ids);
            }
            return result;
        }

        /**
         * Positions from which an exit is reached with certainty. Start with every position as a
         * candidate; a move is safe if none of its outcomes is a catch or leaves the candidates.
         * Keep the candidates from which safe moves can reach an exit, and repeat until nothing
         * changes.
         */
        private boolean certainWin(int first) {
            int n = positions.size();
            List<List<int[]>> predecessors = new ArrayList<>(n);
            for (int i = 0; i < n; i++) {
                predecessors.add(new ArrayList<>());
            }
            for (int p = 0; p < n; p++) {
                List<int[]> ms = moves.get(p);
                for (int m = 0; m < ms.size(); m++) {
                    for (int o : ms.get(m)) {
                        if (o >= 0) {
                            predecessors.get(o).add(new int[] {p, m});
                        }
                    }
                }
            }
            boolean[] candidate = new boolean[n];
            Arrays.fill(candidate, true);
            boolean changed = true;
            while (changed) {
                boolean[][] safe = new boolean[n][];
                boolean[] reaches = new boolean[n];
                Deque<Integer> work = new ArrayDeque<>();
                for (int p = 0; p < n; p++) {
                    List<int[]> ms = moves.get(p);
                    safe[p] = new boolean[ms.size()];
                    if (!candidate[p]) {
                        continue;
                    }
                    for (int m = 0; m < ms.size(); m++) {
                        boolean ok = true;
                        boolean wins = false;
                        for (int o : ms.get(m)) {
                            if (o == CAUGHT || (o >= 0 && !candidate[o])) {
                                ok = false;
                                break;
                            }
                            wins |= o == WON;
                        }
                        safe[p][m] = ok;
                        if (ok && wins && !reaches[p]) {
                            reaches[p] = true;
                            work.add(p);
                        }
                    }
                }
                while (!work.isEmpty()) {
                    for (int[] pm : predecessors.get(work.poll())) {
                        int p = pm[0];
                        if (!reaches[p] && candidate[p] && safe[p][pm[1]]) {
                            reaches[p] = true;
                            work.add(p);
                        }
                    }
                }
                changed = false;
                for (int p = 0; p < n; p++) {
                    if (candidate[p] && !reaches[p]) {
                        candidate[p] = false;
                        changed = true;
                    }
                }
            }
            return candidate[first];
        }
    }
}
