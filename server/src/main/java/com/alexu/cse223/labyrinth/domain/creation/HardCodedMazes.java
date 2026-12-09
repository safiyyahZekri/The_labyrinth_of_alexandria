package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.InvalidMazeException;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.MazeValidator;
import com.alexu.cse223.labyrinth.domain.model.Position;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.ArrayList;

/**
 * The two mazes that ship with the game, written as text so they can be read and
 * edited by eye, plus the loader that turns text into a validated {@link Maze}.
 *
 * <p>Legend: {@code #} wall, {@code .} floor, {@code S} entrance, {@code E} exit,
 * {@code W} well, and the digits {@code 1}-{@code 9} for loopholes. Each digit must
 * appear exactly twice; the two cells with the same digit are partners.
 *
 * <p>Every maze returned by this class has passed {@link MazeValidator}, so callers
 * never see an unwinnable maze. Later weeks can replace this class with a catalogue
 * behind a {@code MazeSource} interface (JSON loader, adapter for the old text format)
 * without touching the domain.
 */
public final class HardCodedMazes {
    /** Id of the first maze: small, with three loops to dodge enemies around and a well at a junction. */
    public static final String CATACOMB_1 = "catacomb-1";
    /** Id of the second maze: two halves with loops, joined only by a loophole, with two exits. */
    public static final String CATACOMB_2 = "catacomb-2";

    private static final Map<String, String[]> LAYOUTS = new LinkedHashMap<>();

    static{
        LAYOUTS.put(CATACOMB_1, new String[]{
            "############",
            "#S...#.....#",
            "#.##.#.###.#",
            "#.#....#...#",
            "#.#.##.#.#.#",
            "#...#..#.#.#",
            "###.#.##.#.#",
            "#...#W#...E#",
            "#.#.....##.#",
            "############"
        });
        LAYOUTS.put(CATACOMB_2, new String[] {
            "##############",
            "#S....##....E#",
            "#.###.#..#...#",
            "#.....#1.....#",
            "#.###.##.###.#",
            "#.....##.....#",
            "#.###.##.#W#.#",
            "#1....##.....#",
            "###W#######.E#",
            "##############"
        });
    }

    private HardCodedMazes(){
    }

    /**
     * Ids of all shipped mazes, in a stable order, for the "list mazes" use case.
     *
     * @return an unmodifiable list with at least two ids
     */
    public static List<String> availableIds(){
        return List.copyOf(LAYOUTS.keySet());
    }

    /**
     * Loads a shipped maze by id.
     *
     * @param id one of {@link #availableIds()}
     * @return a fresh, validated maze
     * @throws MazeNotFoundException if the id is unknown
     */
    public static Maze load(String id){
        String[] rows = LAYOUTS.get(id);
        if (rows==null){
            throw new MazeNotFoundException(id);
        }
        return fromRows(id, rows);
    }

    /**
     * Parses a text layout into a maze and rejects it if it breaks any rule: unknown
     * character, ragged rows, wrong size, entrance/exit count, unpaired loophole digit,
     * or an exit the hero cannot reach (BFS check).
     *
     * @param id   the id to give the maze
     * @param rows one string per row, all of the same length, using the legend above
     * @return the validated maze
     * @throws InvalidMazeException if the layout violates a maze rule
     * @throws NullPointerException if an argument is {@code null}
     */
    public static Maze fromRows(String id, String... rows){
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(rows, "rows");
        if (rows.length == 0){
            throw new InvalidMazeException("A maze needs at least one row");
        }

        CellType[][] layout = new CellType[rows.length][];
        Map<Character, List<Position>> loopholesByDigit = new HashMap<>();

        for (int y=0; y<rows.length; y++){
            String row = Objects.requireNonNull(rows[y], "row "+y);
            if (row.length() != rows[0].length()){
                throw new InvalidMazeException("Row "+ y+ " has length "+ row.length()+ " but row 0 has length "+ rows[0].length());
            }
            layout[y] = new CellType[row.length()];
            for (int x=0; x< row.length(); x++){
                char c= row.charAt(x);
                layout[y][x] = typeOf(c, x, y);
                if (layout[y][x] == CellType.LOOPHOLE){
                    loopholesByDigit.computeIfAbsent(c, k -> new ArrayList<>()).add(new Position(x, y));
                }
            }
        }

        Map<Position, Position> pairs = new HashMap<>();
        for (Map.Entry<Character, List<Position>> e: loopholesByDigit.entrySet()){
            List<Position> ends = e.getValue();
            if (ends.size() != 2){
                throw new InvalidMazeException("Loophole '"+ e.getKey()+ "' appears "+ ends.size()+" time(s); it must appear exactly twice");
            }
            pairs.put(ends.get(0), ends.get(1));
            pairs.put(ends.get(1), ends.get(0));
        }

        Maze maze = new Maze(id, layout, pairs);
        MazeValidator.requireAllExitsReachable(maze);
        return maze;
    }

    private static CellType typeOf(char c, int x, int y){
        return switch (c){
            case '#'-> CellType.WALL;
            case '.'-> CellType.FLOOR;
            case 'S'-> CellType.ENTRANCE;
            case 'E'-> CellType.EXIT;
            case 'W'-> CellType.WELL;
            default -> {
                if (c>= '1' && c<= '9'){
                    yield CellType.LOOPHOLE;
                }
                throw new InvalidMazeException("Unknown character '"+ c+ "' at (" + x + ", " + y + ")");
            }
        };
    }
}
