package com.alexu.cse223.labyrinth.domain.model;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Checks the one maze rule that needs a graph search: every EXIT must be reachable
 * from the ENTRANCE. Uses breadth-first search (BFS) over the cells.
 *
 * <p>What "reachable" means here (a decision to state in the README):
 * <ul>
 *   <li>The hero walks one orthogonal step at a time and never through a WALL.</li>
 *   <li>A WELL is <em>not</em> passable. Stepping into one costs a life and sends the
 *       hero back to the entrance, so a path through a well can never be completed.
 *       This is slightly stricter than "non-wall cells" and guarantees that a maze that
 *       passes the check is genuinely winnable.</li>
 *   <li>A LOOPHOLE is a bridge: reaching one also reaches its partner, and the search
 *       continues from there. This matches the rule that arriving through a loophole
 *       does not trigger the partner again.</li>
 * </ul>
 */
public final class MazeValidator {
    private MazeValidator(){

    }

    /**
     * Runs BFS from the entrance and collects every cell the hero can reach.
     *
     * @param maze the maze to explore; must not be {@code null}
     * @return the reachable positions, including the entrance itself; never empty
     * @throws NullPointerException if {@code maze} is {@code null}
     */
    public static Set<Position> reachableFromEntrance(Maze maze){
        Set<Position> visited = new HashSet<>();
        Deque<Position> queue = new ArrayDeque<>();

        enqueueIfNew(maze.getEntrance(), visited, queue);
        while (!queue.isEmpty()){
            Position current = queue.poll();
            CellType type = maze.cellAt(current).type();

            if (type== CellType.LOOPHOLE){
                enqueueIfNew(maze.partnerOf(current), visited, queue);
            }
            for (Position next: maze.neighbours(current)){
                if (maze.cellAt(next).type() != CellType.WELL){
                    enqueueIfNew(next, visited, queue);
                }
            }
        }
        return visited;
    }

    private static void enqueueIfNew(Position p, Set<Position> visited, Deque<Position> queue){
        if (visited.add(p)){
            queue.add(p);
        }
    }

    /**
     * Tells whether every exit of the maze can be reached from its entrance.
     *
     * @param maze the maze to test; must not be {@code null}
     * @return {@code true} if all exits are reachable
     * @throws NullPointerException if {@code maze} is {@code null}
     */
    public static boolean allExitsReachable(Maze maze) {
        return reachableFromEntrance(maze).containsAll(maze.getExits());
    }

    /**
     * Same check as {@link #allExitsReachable(Maze)}, but reports the problem. This is
     * what a maze loader calls to reject an unwinnable maze.
     *
     * @param maze the maze to test; must not be {@code null}
     * @throws InvalidMazeException listing every exit that cannot be reached
     * @throws NullPointerException if {@code maze} is {@code null}
     */
    public static void requireAllExitsReachable(Maze maze) {
        Set<Position> reachable = reachableFromEntrance(maze);
        List<Position> unreachable = new ArrayList<>();
        for (Position exit : maze.getExits()) {
            if (!reachable.contains(exit)) {
                unreachable.add(exit);
            }
        }
        if (!unreachable.isEmpty()) {
            throw new InvalidMazeException("Maze '" + maze.getId() + "' has exits the hero can never reach: " + unreachable);
        }
    }
}
