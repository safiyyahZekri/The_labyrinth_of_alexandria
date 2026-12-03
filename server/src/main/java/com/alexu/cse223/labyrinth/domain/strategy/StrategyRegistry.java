package com.alexu.cse223.labyrinth.domain.strategy;

import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Looks up an {@link EnemyMovementStrategy} by level name ("EASY", "MEDIUM", ...).
 *
 * <p>This is what lets the rest of the code say "give me the strategy for level X" without
 * an {@code if/else} chain: adding a new difficulty means registering one more entry, and no
 * caller changes (Open/Closed principle).
 *
 * <p>A new registry already knows the built-in levels: {@code EASY} (random walk),
 * {@code MEDIUM} (greedy chase with {@link GreedyChaseStrategy#DEFAULT_RADIUS}) and
 * {@code HARD} (shortest-path chase). More can be
 * added with {@link #register(String, EnemyMovementStrategy)}.
 *
 * <p>Level names are case-insensitive and ignore surrounding spaces, so {@code "easy"},
 * {@code " Easy "} and {@code "EASY"} are the same level. The registry is thread-safe.
 */
public class StrategyRegistry {

    /** Name of the built-in random-walk level. */
    public static final String EASY = "EASY";
    /** Name of the built-in greedy-chase level. */
    public static final String MEDIUM = "MEDIUM";
    /** Name of the built-in shortest-path-chase level. */
    public static final String HARD = "HARD";

    // LinkedHashMap keeps registration order, so levels() lists EASY, MEDIUM, HARD in that order.
    // All access goes through synchronized methods because LinkedHashMap is not thread-safe.
    private final Map<String, EnemyMovementStrategy> strategies = new LinkedHashMap<>();

    /** Creates a registry containing the built-in levels. */
    public StrategyRegistry() {
        register(EASY, new RandomWalkStrategy());
        register(MEDIUM, new GreedyChaseStrategy());
        register(HARD, new ShortestPathChaseStrategy());
    }

    /**
     * Adds a level, or replaces the strategy of an existing one (its position in
     * {@link #levels()} is kept).
     *
     * @param level    the level name; must not be {@code null} or blank
     * @param strategy the strategy its enemies use; must not be {@code null}
     * @throws IllegalArgumentException if {@code level} is {@code null} or blank
     * @throws NullPointerException     if {@code strategy} is {@code null}
     */
    public synchronized void register(String level, EnemyMovementStrategy strategy) {
        if (level == null || level.isBlank()) {
            throw new IllegalArgumentException("level name must not be null or blank");
        }
        Objects.requireNonNull(strategy, "strategy");
        strategies.put(normalise(level), strategy);
    }

    /**
     * Finds the strategy of a level.
     *
     * @param level the level name, in any letter case; may be {@code null}
     * @return the strategy, or {@code null} if the level is unknown (or {@code level} is
     *         {@code null}); the caller decides how to report an unknown level
     */
    public synchronized EnemyMovementStrategy get(String level) {
        if (level == null) {
            return null;
        }
        return strategies.get(normalise(level));
    }

    /**
     * The names of all registered levels, upper-case, in registration order.
     *
     * @return a new set that iterates in registration order; changing it does not affect the
     *         registry
     */
    public synchronized Set<String> levels() {
        return new LinkedHashSet<>(strategies.keySet());
    }

    private static String normalise(String level) {
        return level.trim().toUpperCase(Locale.ROOT);
    }
}