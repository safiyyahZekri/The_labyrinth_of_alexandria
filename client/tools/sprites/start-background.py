"""
Draws the start screen's background: a glimpse of a random maze, built from the board's tile atlas.

    python tools/sprites/start-background.py            (run from client/; needs Pillow)

Reads  public/sprites/maze-tiles.png          (baked by bake.py; its layout is described there)
Writes public/backgrounds/start-maze.png
       src/app/components/start-screen/start-maze-map.ts   (its corridors, for the wandering enemies)

The maze is generated larger than the picture and a window is cut from its middle, off the tile
grid, so walls run off every edge and the picture reads as part of a bigger labyrinth. The seed is
fixed, so running the script again gives the same picture; change SEED for a different maze.
Walls pick their tiles with the same rule as src/app/components/maze-board/maze-tiles.ts, so the
background looks like the board the player is about to walk.
"""

import random
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
CLIENT = HERE.parent.parent
ATLAS = CLIENT / "public" / "sprites" / "maze-tiles.png"
OUT = CLIENT / "public" / "backgrounds" / "start-maze.png"
MAP_OUT = CLIENT / "src" / "app" / "components" / "start-screen" / "start-maze-map.ts"

SEED = 1798  # any number; it only decides which maze is drawn
T = 32  # one cell, as in the atlas

# The maze, in rooms: each room is one floor cell, with wall cells between rooms (2n + 1 cells).
ROOMS_W, ROOMS_H = 30, 20
# Share of dead ends opened into loops, so it looks like a labyrinth and not a tree.
BRAID = 0.25

# The window cut out of the maze, in cells. Starting half a cell in cuts every edge mid-tile.
VIEW_X, VIEW_Y = 9.5, 8.5
VIEW_W, VIEW_H = 42, 24

# Atlas places (col, row), as in bake.py and maze-tiles.ts.
FLOOR, FLOOR_WORN = (0, 0), (1, 0)
WELL, LOOPHOLE, EXIT = (2, 0), (3, 0), (5, 0)


def carve(rng):
    """A perfect maze by depth-first search, as a grid of booleans (True = wall)."""
    w, h = 2 * ROOMS_W + 1, 2 * ROOMS_H + 1
    wall = [[True] * w for _ in range(h)]
    start = (rng.randrange(ROOMS_W), rng.randrange(ROOMS_H))
    seen = {start}
    stack = [start]
    wall[2 * start[1] + 1][2 * start[0] + 1] = False
    while stack:
        rx, ry = stack[-1]
        steps = [(dx, dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                 if 0 <= rx + dx < ROOMS_W and 0 <= ry + dy < ROOMS_H and (rx + dx, ry + dy) not in seen]
        if not steps:
            stack.pop()
            continue
        dx, dy = rng.choice(steps)
        nx, ny = rx + dx, ry + dy
        wall[2 * ry + 1 + dy][2 * rx + 1 + dx] = False
        wall[2 * ny + 1][2 * nx + 1] = False
        seen.add((nx, ny))
        stack.append((nx, ny))
    return wall


def dead_ends(wall):
    h, w = len(wall), len(wall[0])
    return [(x, y) for y in range(1, h - 1, 2) for x in range(1, w - 1, 2)
            if sum(wall[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) == 3]


def braid(wall, rng):
    """Knocks a wall out of some dead ends, joining them to a neighbouring corridor."""
    h, w = len(wall), len(wall[0])
    for x, y in dead_ends(wall):
        if rng.random() >= BRAID:
            continue
        options = [(dx, dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                   if wall[y + dy][x + dx] and 0 < x + 2 * dx < w - 1 and 0 < y + 2 * dy < h - 1]
        if options:
            dx, dy = rng.choice(options)
            wall[y + dy][x + dx] = False


def in_view(x, y):
    return VIEW_X <= x < VIEW_X + VIEW_W - 1 and VIEW_Y <= y < VIEW_Y + VIEW_H - 1


def features(wall, rng):
    """A few wells, loopholes and one exit arch, in dead ends inside the window."""
    spots = [p for p in dead_ends(wall) if in_view(*p)]
    rng.shuffle(spots)
    placed = {}
    for tile, count in ((EXIT, 1), (WELL, 2), (LOOPHOLE, 3)):
        for _ in range(count):
            if spots:
                placed[spots.pop()] = tile
    return placed


def wall_tile(wall, x, y):
    """The same rule as wallTile() in maze-tiles.ts; outside the maze counts as wall."""
    h, w = len(wall), len(wall[0])

    def is_wall(dx, dy):
        cx, cy = x + dx, y + dy
        return not (0 <= cx < w and 0 <= cy < h) or wall[cy][cx]

    col = (4 if is_wall(0, -1) else 0) + (2 if is_wall(1, 0) else 0) + (1 if is_wall(-1, 0) else 0)
    if is_wall(0, 1):
        return col, 1
    closed_w = not (is_wall(-1, 0) and not is_wall(-1, 1))
    closed_e = not (is_wall(1, 0) and not is_wall(1, 1))
    return col, 2 + (1 if closed_w else 0) + (2 if closed_e else 0)


def is_worn(x, y):
    """The same scatter as isWorn() in maze-tiles.ts: about one floor in seven is the worn one."""
    return (((x * 73856093) & 0xFFFFFFFF) ^ ((y * 19349663) & 0xFFFFFFFF)) % 7 == 0


def write_map(wall, placed):
    """The cells the picture shows, even in part, as rows of '#' (wall) and '.' (floor)."""
    x0, y0 = int(VIEW_X), int(VIEW_Y)
    x1, y1 = int(VIEW_X + VIEW_W + 0.999), int(VIEW_Y + VIEW_H + 0.999)
    rows = ["".join("#" if wall[y][x] else "." for x in range(x0, x1)) for y in range(y0, y1)]
    lines = ",\n".join(f"    '{r}'" for r in rows)
    # The exit arch, in the map's cells (the screen lights it as the game does).
    ex, ey = next(p for p, t in placed.items() if t == EXIT)
    MAP_OUT.write_text(
        "// Generated by tools/sprites/start-background.py: do not edit by hand.\n"
        "\n"
        "/** The corridors of the start screen's background maze, for the enemies that wander it. */\n"
        "export const START_MAZE_MAP = {\n"
        f"  /** One cell, in pixels of public/backgrounds/start-maze.png. */\n"
        f"  cell: {T},\n"
        f"  /** The picture's size in pixels. */\n"
        f"  width: {VIEW_W * T},\n"
        f"  height: {VIEW_H * T},\n"
        f"  /** Where the first row's first cell starts in the picture, in cells (the cut is off-grid). */\n"
        f"  offsetX: {x0 - VIEW_X},\n"
        f"  offsetY: {y0 - VIEW_Y},\n"
        f"  /** The exit arch's cell in the rows below (its glow is drawn over the picture). */\n"
        f"  exit: {{ x: {ex - x0}, y: {ey - y0} }},\n"
        f"  rows: [\n{lines},\n  ],\n"
        "} as const;\n",
        encoding="utf-8",
    )
    print(f"wrote {MAP_OUT}")


def main():
    rng = random.Random(SEED)
    wall = carve(rng)
    braid(wall, rng)
    placed = features(wall, rng)

    atlas = Image.open(ATLAS).convert("RGBA")

    def tile(col, row):
        return atlas.crop((col * T, row * T, (col + 1) * T, (row + 1) * T))

    h, w = len(wall), len(wall[0])
    maze = Image.new("RGBA", (w * T, h * T))
    for y in range(h):
        for x in range(w):
            maze.alpha_composite(tile(*(FLOOR_WORN if is_worn(x, y) else FLOOR)), (x * T, y * T))
            if wall[y][x]:
                maze.alpha_composite(tile(*wall_tile(wall, x, y)), (x * T, y * T))
            elif (x, y) in placed:
                maze.alpha_composite(tile(*placed[(x, y)]), (x * T, y * T))

    left, top = int(VIEW_X * T), int(VIEW_Y * T)
    view = maze.crop((left, top, left + VIEW_W * T, top + VIEW_H * T)).convert("RGB")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    view.save(OUT, optimize=True)
    print(f"wrote {OUT} ({view.width} x {view.height})")
    write_map(wall, placed)


if __name__ == "__main__":
    main()
