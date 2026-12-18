package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Remembers the answers of another {@link StartCheck} (Decorator pattern), so a start that was
 * checked once is never searched again.
 *
 * <p>This matters for {@link WinnableStartCheck}, which can take a second on a large maze: a game
 * replayed with the same seed (a restart, or a seed from the server's pool of prepared HARD
 * seeds) draws the same enemy starts, so its check is answered from memory at once.
 *
 * <p>An answer is stored per maze <em>object</em> and list of start cells. {@link Maze} does not
 * override {@code equals}, so a maze that is loaded again, even under the same id, starts with
 * no answers. Safe to share between threads; two threads asking about the same new start at the
 * same moment may both search it, and get the same answer.
 */
public final class CachingStartCheck implements StartCheck {

    private record Key(Maze maze, List<Position> starts) { }

    private final StartCheck check;
    private final Map<Key, Boolean> answers = new ConcurrentHashMap<>();

    /**
     * Wraps a check.
     *
     * @param check the check whose answers are remembered; must not be {@code null} and must
     *              always give the same answer for the same maze and starts
     * @throws NullPointerException if {@code check} is {@code null}
     */
    public CachingStartCheck(StartCheck check) {
        this.check = Objects.requireNonNull(check, "check");
    }

    /**
     * {@inheritDoc}
     *
     * <p>Asks the wrapped check only the first time these starts are seen in this maze.
     *
     * @throws NullPointerException if {@code maze} or {@code enemyStarts} is {@code null}
     */
    @Override
    public boolean accepts(Maze maze, List<Position> enemyStarts) {
        Key key = new Key(Objects.requireNonNull(maze, "maze"), List.copyOf(enemyStarts));
        Boolean known = answers.get(key);
        if (known != null) {
            return known;
        }
        // Not computeIfAbsent: the search can be long, and it must not block other keys.
        boolean answer = check.accepts(maze, key.starts());
        answers.putIfAbsent(key, answer);
        return answer;
    }

    /**
     * Tells whether an answer for these starts is already remembered, without asking the check.
     *
     * @param maze        the maze; must not be {@code null}
     * @param enemyStarts the enemies' start cells; must not be {@code null}
     * @return {@code true} if {@link #accepts(Maze, List)} would answer from memory
     * @throws NullPointerException if an argument is {@code null}
     */
    public boolean knows(Maze maze, List<Position> enemyStarts) {
        return answers.containsKey(new Key(Objects.requireNonNull(maze, "maze"), List.copyOf(enemyStarts)));
    }

    /**
     * Remembers an answer found earlier, for example by a run before the server started, without
     * asking the check. An answer already remembered for these starts is kept.
     *
     * @param maze        the maze; must not be {@code null}
     * @param enemyStarts the enemies' start cells; must not be {@code null}
     * @param answer      what the check answered for them
     * @throws NullPointerException if {@code maze} or {@code enemyStarts} is {@code null}
     */
    public void remember(Maze maze, List<Position> enemyStarts, boolean answer) {
        answers.putIfAbsent(new Key(Objects.requireNonNull(maze, "maze"), List.copyOf(enemyStarts)), answer);
    }
}
