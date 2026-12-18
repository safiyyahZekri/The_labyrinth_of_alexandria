package com.alexu.cse223.labyrinth.domain.model;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * How hard a maze's path is to walk, without enemies: used to list the mazes from easiest to
 * hardest. Enemies, gems and the level are left out on purpose; this is only about the layout.
 *
 * <p>Two things make a path hard to find in the fog: its length, and the number of wrong turns
 * the hero passes on the way. So the score is the shortest route to the nearest exit, plus two
 * for every side opening along it:
 * <ul>
 *   <li>{@code steps}: the number of moves on the shortest route from the entrance to the
 *       nearest exit, moving as the hero does: never through a wall or into a well, and a step
 *       onto a loophole lands on its partner (the same rules as {@link MazeValidator});</li>
 *   <li>{@code sideOpenings}: on every cell of that route except the exit, the moves that
 *       neither continue the route nor step back to the cell the hero came from. Each is a
 *       chance to take a wrong turn;</li>
 *   <li>{@code score = steps + 2 * sideOpenings}.</li>
 * </ul>
 *
 * <p>The search visits neighbours in the fixed order of {@link Direction#values()}, so the same
 * maze always gets the same route and score.
 *
 * @param steps        moves on the shortest route from the entrance to the nearest exit
 * @param sideOpenings wrong turns the hero passes along that route
 */
public record PathDifficulty(int steps, int sideOpenings) {

    /** Weight of one side opening against one step of the route. */
    public static final int SIDE_OPENING_WEIGHT = 2;

    /**
     * Measures a maze.
     *
     * @param maze the maze; must not be {@code null}, and an exit must be reachable from its
     *             entrance (every maze from a loader is, see {@link MazeValidator})
     * @return the route length and side openings of the maze
     * @throws NullPointerException if {@code maze} is {@code null}
     * @throws InvalidMazeException if no exit can be reached
     */
    public static PathDifficulty of(Maze maze) {
        Objects.requireNonNull(maze, "maze");
        List<Position> route = shortestRoute(maze);
        int side = 0;
        for (int i = 0; i < route.size() - 1; i++) {
            Position here = route.get(i);
            Position next = route.get(i + 1);
            Position previous = i > 0 ? route.get(i - 1) : null;
            for (Position step : heroSteps(maze, here)) {
                if (!landing(maze, step).equals(next) && !step.equals(previous)) {
                    side++;
                }
            }
        }
        return new PathDifficulty(route.size() - 1, side);
    }

    /**
     * The value the mazes are sorted by: higher is harder.
     *
     * @return {@code steps + 2 * sideOpenings}
     */
    public int score() {
        return steps + SIDE_OPENING_WEIGHT * sideOpenings;
    }

    /** Breadth-first search from the entrance; stops at the first exit it takes out of the queue. */
    private static List<Position> shortestRoute(Maze maze) {
        Set<Position> exits = new HashSet<>(maze.getExits());
        Map<Position, Position> cameFrom = new HashMap<>();
        Deque<Position> queue = new ArrayDeque<>();
        cameFrom.put(maze.getEntrance(), null);
        queue.add(maze.getEntrance());
        while (!queue.isEmpty()) {
            Position current = queue.poll();
            if (exits.contains(current)) {
                List<Position> route = new ArrayList<>();
                for (Position p = current; p != null; p = cameFrom.get(p)) {
                    route.add(p);
                }
                Collections.reverse(route);
                return route;
            }
            for (Position step : heroSteps(maze, current)) {
                Position landed = landing(maze, step);
                if (!cameFrom.containsKey(landed)) {
                    cameFrom.put(landed, current);
                    queue.add(landed);
                }
            }
        }
        throw new InvalidMazeException("Maze '" + maze.getId() + "' has no exit the hero can reach");
    }

    /** The cells the hero may step onto from {@code p} without losing a life: no walls, no wells. */
    private static List<Position> heroSteps(Maze maze, Position p) {
        List<Position> steps = new ArrayList<>(4);
        for (Position next : maze.neighbours(p)) {
            if (maze.cellAt(next).type() != CellType.WELL) {
                steps.add(next);
            }
        }
        return steps;
    }

    /** Where the hero ends up after stepping onto {@code step}: a loophole's partner, else the cell. */
    private static Position landing(Maze maze, Position step) {
        return maze.cellAt(step).type() == CellType.LOOPHOLE ? maze.partnerOf(step) : step;
    }
}
