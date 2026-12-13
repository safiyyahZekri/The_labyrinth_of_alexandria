package com.alexu.cse223.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * An immutable rectangular grid of {@link Cell}s: the layout of one labyrinth.
 *
 * <p>The constructor enforces the structural rules of the assignment (size between
 * 8 and 40, exactly one entrance, at least one exit, loopholes in matching pairs).
 * That every exit can actually be reached is a graph question and is checked
 * separately by {@link MazeValidator}.
 *
 * <p>The maze never changes during a game, so many games can share one instance.
 * Cells are stored row by row: the cell at position (x, y) is {@code cells[y][x]}.
 */
public final class Maze {
    /** The smallest width or height a maze may have, from the assignment (8 cells). */
    public static final int MIN_SIZE = 8;
    /** The largest width or height a maze may have, from the assignment (40 cells). */
    public static final int MAX_SIZE = 40;

    private final String id;
    private final int width;
    private final int height;
    private final Cell[][] cells;
    private final Position entrance;
    private final List<Position> exits;
    private final Map<Position, Position> loopholePairs;
    /**
     * Builds a maze from a grid of cell types.
     *
     * @param id            catalogue id of the maze, such as {@code "catacomb-1"}; not null
     * @param layout        terrain by row: {@code layout[y][x]} is the type of cell (x, y).
     *                      Must be rectangular, with width and height each in
     *                      [{@value #MIN_SIZE}, {@value #MAX_SIZE}]. It is copied, so later
     *                      changes to the array do not affect the maze
     * @param loopholePairs maps each LOOPHOLE position to its partner, with <em>both</em>
     *                      directions present (a to b and b to a). Copied as well
     * @throws NullPointerException if an argument is {@code null}
     * @throws InvalidMazeException if the size is out of range, the grid is not
     *                              rectangular, there is not exactly one ENTRANCE, there is no
     *                              EXIT, or the loophole pairs do not match the LOOPHOLE cells
     */
    public Maze(String id, CellType[][] layout, Map<Position, Position> loopholePairs){
        this.id = Objects.requireNonNull(id, "id");
        Objects.requireNonNull(layout, "layout");
        Objects.requireNonNull(loopholePairs, "loopholePairs");

        this.height = layout.length;
        if (height < MIN_SIZE || height >MAX_SIZE){
            throw new InvalidMazeException("Height must be "+ MIN_SIZE+ ".."+ MAX_SIZE+ " but was "+ height);
        }

        this.width = layout[0].length;
        if (width < MIN_SIZE || width >MAX_SIZE){
            throw new InvalidMazeException("Width must be "+ MIN_SIZE+ ".."+ MAX_SIZE+ " but was "+ width);
        }

        this.cells = new Cell[height][width];
        List<Position> entrances = new ArrayList<>();
        List<Position> exitList = new ArrayList<>();
        List<Position> loopholes = new ArrayList<>();
        for (int y = 0; y< height; y++){
            if (layout[y].length != width) {
                throw new InvalidMazeException("Row " + y + " has " + layout[y].length
                        + " cells but row 0 has " + width + "; the grid must be rectangular");
            }
            for (int x = 0; x < width; x++) {
                Position p = new Position(x, y);
                CellType type = Objects.requireNonNull(layout[y][x], "cell type at " + p);
                cells[y][x] = new Cell(p, type);
                switch (type) {
                    case ENTRANCE -> entrances.add(p);
                    case EXIT -> exitList.add(p);
                    case LOOPHOLE -> loopholes.add(p);
                    default -> { /* WALL, FLOOR and WELL need no bookkeeping */ }
                }
            }
        }

        if (entrances.size() != 1) {
            throw new InvalidMazeException("A maze needs exactly one ENTRANCE but has " + entrances.size());
        }
        if (exitList.isEmpty()) {
            throw new InvalidMazeException("A maze needs at least one EXIT");
        }
        this.entrance = entrances.get(0);
        this.exits = List.copyOf(exitList);

        checkLoopholePairs(loopholes, loopholePairs);
        this.loopholePairs = Map.copyOf(loopholePairs);
    }

    private void checkLoopholePairs(List<Position> loopholes, Map<Position, Position> pairs){
        if (pairs.size() != loopholes.size()) {
            throw new InvalidMazeException("There are " + loopholes.size() + " LOOPHOLE cells but "
                    + pairs.size() + " entries in the pairing; every loophole needs exactly one partner");
        }
        for (Position p : loopholes) {
            Position partner = pairs.get(p);
            if (partner == null) {
                throw new InvalidMazeException("Loophole at " + p + " has no partner");
            }
            if (partner.equals(p)) {
                throw new InvalidMazeException("Loophole at " + p + " is paired with itself");
            }
            if (!isInside(partner) || cells[partner.y()][partner.x()].type() != CellType.LOOPHOLE) {
                throw new InvalidMazeException("Partner " + partner + " of loophole " + p + " is not a LOOPHOLE cell");
            }
            if (!p.equals(pairs.get(partner))) {
                throw new InvalidMazeException("Loophole pairing is not symmetric between " + p + " and " + partner);
            }
        }
    }

    /**
     * Catalogue id of this maze, used by the API to load it.
     *
     * @return the id given at construction
     */
    public String getId() {
        return id;
    }

    /**
     * Number of columns.
     *
     * @return a value in [{@value #MIN_SIZE}, {@value #MAX_SIZE}]
     */
    public int getWidth() {
        return width;
    }

    /**
     * Number of rows.
     *
     * @return a value in [{@value #MIN_SIZE}, {@value #MAX_SIZE}]
     */
    public int getHeight() {
        return height;
    }

    /**
     * Where the hero starts and where she returns after losing a life.
     *
     * @return the single ENTRANCE position
     */
    public Position getEntrance() {
        return entrance;
    }

    /**
     * All EXIT positions, in row-by-row order.
     *
     * @return an unmodifiable list with at least one element
     */
    public List<Position> getExits() {
        return exits;
    }

    /**
     * Whether a position is a real cell of this grid.
     *
     * @param p the position to test; must not be {@code null}
     * @return {@code true} if 0 &lt;= x &lt; width and 0 &lt;= y &lt; height
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public boolean isInside(Position p) {
        Objects.requireNonNull(p, "p");
        return p.x() >= 0 && p.x() < width && p.y() >= 0 && p.y() < height;
    }

    /**
     * The cell at a position.
     *
     * @param p a position inside the grid; must not be {@code null}
     * @return the cell there
     * @throws IllegalArgumentException if {@code p} is outside the grid (use
     *                                  {@link #isInside(Position)} first when unsure)
     */
    public Cell cellAt(Position p) {
        if (!isInside(p)) {
            throw new IllegalArgumentException("Position " + p + " is outside the " + width + "x" + height + " maze");
        }
        return cells[p.y()][p.x()];
    }

    /**
     * Whether the hero may move onto this position. This is the check behind the
     * "illegal move" rule: walls and off-grid positions are rejected, everything
     * else is allowed (including wells and loopholes).
     *
     * @param p the position to test; must not be {@code null}
     * @return {@code false} for positions outside the grid and for WALL cells
     */
    public boolean isWalkable(Position p) {
        return isInside(p) && cells[p.y()][p.x()].isWalkable();
    }

    /**
     * The position at the other end of a loophole.
     *
     * @param loophole the position of a LOOPHOLE cell
     * @return the paired LOOPHOLE position
     * @throws IllegalArgumentException if {@code loophole} is not a loophole cell of this maze
     */
    public Position partnerOf(Position loophole) {
        Position partner = loopholePairs.get(loophole);
        if (partner == null) {
            throw new IllegalArgumentException("No loophole at " + loophole);
        }
        return partner;
    }

    /**
     * The walkable orthogonal neighbours of a position, in the fixed order UP, DOWN,
     * LEFT, RIGHT. The fixed order matters: with a seeded random source, a strategy
     * that picks "neighbour number k" must get the same cell on every replay.
     * Walls and off-grid cells are left out; wells and loopholes are included. These
     * are the hero's moves; enemies use {@link #enemyNeighbours(Position, Position)}.
     *
     * @param p a position; need not be walkable itself, but must not be {@code null}
     * @return a new list with 0 to 4 positions
     */
    public List<Position> neighbours(Position p) {
        List<Position> result = new ArrayList<>(4);
        for (Direction d : Direction.values()) {
            Position next = p.move(d);
            if (isWalkable(next)) {
                result.add(next);
            }
        }
        return result;
    }

    /**
     * Whether an enemy may step onto {@code p}. This is the one place that holds the enemy rule,
     * so the strategies and the game engine cannot disagree about it:
     * <ul>
     *   <li>walls and off-grid cells: never (as for the hero);</li>
     *   <li>wells: never;</li>
     *   <li>the entrance: never, even while the hero stands on it. The hero respawns there
     *       after losing a life, so this keeps the entrance safe and a hero can lose at most
     *       one life per turn;</li>
     *   <li>loopholes: never, even while the hero stands on one. A hero who teleports lands on
     *       a loophole, so this makes landing safe, as the entrance is after a respawn;</li>
     *   <li>floor and exit cells: always.</li>
     * </ul>
     *
     * @param p    the cell the enemy wants to step onto; must not be {@code null}
     * @param hero the hero's position, or {@code null} if it is not known. No cell depends on it
     *             any more (loopholes used to); it is kept so the strategies need not change
     * @return {@code true} if an enemy may stand on {@code p}
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public boolean isEnterableByEnemy(Position p, Position hero) {
        Objects.requireNonNull(p, "p");
        if (!isWalkable(p)) {
            return false;
        }
        CellType type = cells[p.y()][p.x()].type();
        return type != CellType.WELL && type != CellType.ENTRANCE && type != CellType.LOOPHOLE;
    }

    /**
     * The neighbours of {@code p} that an enemy may step onto (see
     * {@link #isEnterableByEnemy(Position, Position)}), in the same fixed order as
     * {@link #neighbours(Position)}: UP, DOWN, LEFT, RIGHT.
     *
     * @param p    the enemy's position; must not be {@code null}
     * @param hero the hero's position, or {@code null} if it is not known
     * @return a new list with 0 to 4 positions
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public List<Position> enemyNeighbours(Position p, Position hero) {
        List<Position> result = new ArrayList<>(4);
        for (Position next : neighbours(p)) {
            if (isEnterableByEnemy(next, hero)) {
                result.add(next);
            }
        }
        return result;
    }
}
