"""
Draws the loss screen's maze scene: the hero runs through the labyrinth towards the exit, thinks he
made it, and dies there, the way his last life was lost (a well or an enemy); either way a hooded
enemy steps out of the exit in front of him.

    python tools/sprites/maze-death-scene.py            (run from client/; needs Pillow)

Reads  public/sprites/maze-tiles.png            (the board's tile atlas, so the maze looks like the game)
       public/sprites/hero.png                  (through escape-scene.py, for the hero's frames)
       tools/sprites/enemy-hooded.png           (the game's hooded enemy, two frames of 32x32)
Writes public/backgrounds/maze-death.png        (480x640: the maze, 15x20 cells of 32 pixels)
       public/sprites/hero-maze.png             (4x2 frames of 32x32: running away from us; the same looking back)
       public/sprites/hero-maze-front.png       (4 frames of 32x32 turned to us: relieved, then screaming)
       public/sprites/maze-enemy.png            (3 frames of 32x32: sway, sway, lunge; row 2 is the eyes alone)

It also prints the CSS keyframes for his run, the enemy that chases him, and the camera, which
the scene's CSS uses as they are.
"""

import importlib.util
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
CLIENT = HERE.parent.parent
ATLAS_IN = CLIENT / "public" / "sprites" / "maze-tiles.png"
MAZE_OUT = CLIENT / "public" / "backgrounds" / "maze-death.png"
HERO_OUT = CLIENT / "public" / "sprites" / "hero-maze.png"
HERO_FRONT_OUT = CLIENT / "public" / "sprites" / "hero-maze-front.png"
ENEMY_OUT = CLIENT / "public" / "sprites" / "maze-enemy.png"
ENEMY_IN = HERE / "enemy-hooded.png"

# The hero's drawing helpers live in escape-scene.py (its name has a dash, so load it by path,
# without leaving a __pycache__ folder behind).
sys.dont_write_bytecode = True
_spec = importlib.util.spec_from_file_location("escape_scene", HERE / "escape-scene.py")
esc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(esc)

T = 32
CLEAR = (0, 0, 0, 0)

W, H = 15, 20
EXIT = (7, 0)
ENTRANCE = (7, H - 1)

# The run: corners of his route, from just inside the entrance up to the cell in front of the exit.
ROUTE = [(7, 18), (7, 16), (4, 16), (4, 13), (8, 13), (8, 10), (12, 10), (12, 7), (9, 7), (9, 4),
         (7, 4), (7, 1)]
# Dead ends off the route, each a list of corners. The one up at (2, 1), left of the exit, is the
# corner he is trapped in when an enemy kills him.
BRANCHES = [
    [(4, 14), (1, 14), (1, 8), (3, 8)],
    [(8, 11), (5, 11), (5, 9)],
    [(10, 10), (10, 15), (13, 15)],
    [(7, 17), (12, 17), (12, 18)],
    [(9, 6), (5, 6), (5, 4)],
    [(5, 16), (5, 18), (2, 18)],
    [(7, 2), (2, 2), (2, 1)],
    [(7, 2), (12, 2), (12, 5), (13, 5)],
]
RUN_MS = 4000
# Part of the run (in route cells) where he looks back over his shoulder.
LOOK_BACK = (12, 18)
# The enemy that chases him comes in through the entrance this long after him, so it stays a few
# cells behind him all the way.
CHASE_DELAY_MS = 700
# The camera keeps him this far down the 270-pixel view.
VIEW_H = 270
FOCUS = 0.5


def carve():
    """The maze as rows of W (wall), . (floor), X (exit) and N (entrance)."""
    grid = [["W"] * W for _ in range(H)]
    for route in [ROUTE] + BRANCHES:
        for x, y in path_cells(route):
            grid[y][x] = "."
    grid[EXIT[1]][EXIT[0]] = "X"
    grid[ENTRANCE[1]][ENTRANCE[0]] = "N"
    return ["".join(r) for r in grid]


def is_wall(x, y):
    return x < 0 or y < 0 or x >= W or y >= H or MAZE[y][x] == "W"


def path_cells(route):
    """Every cell along a route of corners, in order."""
    cells = [route[0]]
    for (x0, y0), (x1, y1) in zip(route, route[1:]):
        steps = max(abs(x1 - x0), abs(y1 - y0))
        for st in range(1, steps + 1):
            cells.append((x0 + (x1 - x0) * st // steps, y0 + (y1 - y0) * st // steps))
    return cells


MAZE = carve()


def wall_tile(x, y):
    """Same rule as maze-tiles.ts wallTile: column from the N/E/W neighbours, row from the south."""
    col = (4 if is_wall(x, y - 1) else 0) + (2 if is_wall(x + 1, y) else 0) + (1 if is_wall(x - 1, y) else 0)
    if is_wall(x, y + 1):
        return col, 1
    closed_west = not (is_wall(x - 1, y) and not is_wall(x - 1, y + 1))
    closed_east = not (is_wall(x + 1, y) and not is_wall(x + 1, y + 1))
    return col, 2 + (1 if closed_west else 0) + (2 if closed_east else 0)


def is_worn(x, y):
    """Same as maze-tiles.ts isWorn (32-bit maths)."""
    def imul(a, b):
        return (a * b) & 0xFFFFFFFF
    h = (imul(x, 73856093) ^ imul(y, 19349663)) & 0xFFFFFFFF
    return h % 7 == 0


def build_maze():
    atlas = Image.open(ATLAS_IN).convert("RGBA")
    tile = lambda col, row: atlas.crop((col * T, row * T, col * T + T, row * T + T))
    img = Image.new("RGBA", (W * T, H * T), (15, 12, 20, 255))
    for y in range(H):
        for x in range(W):
            c = MAZE[y][x]
            img.alpha_composite(tile(1 if is_worn(x, y) else 0, 0), (x * T, y * T))
            if c == "W":
                img.alpha_composite(tile(*wall_tile(x, y)), (x * T, y * T))
            elif c == "X":
                img.alpha_composite(tile(5, 0), (x * T, y * T))
            elif c == "N":
                img.alpha_composite(tile(4, 0), (x * T, y * T))
    img.save(MAZE_OUT)


def back_frame(src, i, looking):
    """Running away from us: the run frame turned round (torch now on the left), the back of his head."""
    img = esc.run_frame(src, i, False).transpose(Image.FLIP_LEFT_RIGHT)
    bob = -1 if i % 2 else 0
    for y in range(0, 11):
        for x in range(10, 22):
            if src.getpixel((x, y))[3]:
                img.putpixel((x, y + bob) if 0 <= y + bob < T else (x, y), CLEAR)
    esc.back_head(img, src, bob)
    if not looking:
        # All hair: cover the sliver of face that back_head leaves for a look over the shoulder.
        for y in range(3, 10):
            for x in range(18, 22):
                p = img.getpixel((x, y + bob)) if 0 <= y + bob < T else CLEAR
                if p[3] and p not in esc.HAIRS:
                    img.putpixel((x, y + bob), esc.HAIR if y < 8 else esc.HAIR_D)
    return img


def build_hero():
    # His clothes are whole in the maze.
    strip = Image.open(esc.HERO_IN).convert("RGBA")
    flames = [strip.crop((f * T, 0, f * T + T, T)) for f in range(6)]
    sheet = Image.new("RGBA", (4 * T, 2 * T), CLEAR)
    for r, looking in enumerate((False, True)):
        for c in range(4):
            fr = back_frame(flames[(c + 2 * r) % 6], c, looking)
            sheet.paste(fr, (c * T, r * T), fr)
    sheet.save(HERO_OUT)

    # Turned to us, the same clean clothes: relieved, then the three frames of his scream.
    front = Image.new("RGBA", (4 * T, T), CLEAR)
    frames = [esc.relief_frame(flames[2])] + [esc.grabbed_frame(flames[(i * 2) % 6], i) for i in range(3)]
    for c, fr in enumerate(frames):
        front.paste(fr, (c * T, 0), fr)
    front.save(HERO_FRONT_OUT)


# The game's enemy: a hooded figure in a crimson cloak with red eyes (enemy-hooded.png, two frames).
EYES = ([(14, 6), (14, 7), (17, 6), (17, 7)], [(17, 6), (17, 7), (20, 6), (20, 7)])
EYE_HOT, EYE_GLOW = (255, 70, 50, 255), (255, 40, 30, 90)


def enemy_frames():
    """0 and 1: the two frames as drawn; 2: lunging, its eyes burning (the leap itself is CSS)."""
    src = Image.open(ENEMY_IN).convert("RGBA")
    frames = [src.crop((i * T, 0, i * T + T, T)) for i in range(2)]
    lunge = frames[0].copy()
    for x, y in EYES[0]:
        lunge.putpixel((x, y), EYE_HOT)
    eyes = []
    for i, f in enumerate((frames[0], frames[1], lunge)):
        e = Image.new("RGBA", (T, T), CLEAR)
        pts = EYES[i % 2]
        for x, y in pts:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in pts:
                    e.putpixel((x + dx, y + dy), EYE_GLOW)
        for x, y in pts:
            e.putpixel((x, y), EYE_HOT)
        eyes.append(e)
    return frames + [lunge], eyes


def build_enemy():
    sheet = Image.new("RGBA", (3 * T, 2 * T), CLEAR)
    bodies, eyes = enemy_frames()
    for i in range(3):
        sheet.paste(bodies[i], (i * T, 0), bodies[i])
        sheet.paste(eyes[i], (i * T, T), eyes[i])
    sheet.save(ENEMY_OUT)


def pct(cell):
    x, y = cell
    return f"left: {100 * x / W:.3f}%; top: {100 * y / H:.3f}%;"


def run_keyframes(name, route, every=1):
    cells = path_cells(route)
    n = len(cells) - 1
    lines = [f"  {100 * i / n:.2f}% {{ {pct(c)} }}" for i, c in enumerate(cells) if i % every == 0 or i == n]
    return f"@keyframes {name} {{\n" + "\n".join(lines) + "\n}"


def camera_keyframes(route):
    cells = path_cells(route)
    n = len(cells) - 1
    world_cqh = 100 * H * T / VIEW_H
    lines = []
    for i, (x, y) in enumerate(cells):
        top_px = min(max((y + 0.5) * T - VIEW_H * FOCUS, 0), H * T - VIEW_H)
        lines.append(f"  {100 * i / n:.2f}% {{ translate: 0 {-top_px / VIEW_H * 100:.2f}cqh; }}")
    return "@keyframes maze-camera {\n" + "\n".join(lines) + "\n}", world_cqh


def facing_keyframes(route):
    cells = path_cells(route)
    n = len(cells) - 1
    a, b = LOOK_BACK
    return ("@keyframes maze-facing {\n"
            f"  0%, {100 * a / n:.2f}% {{ background-position-y: 0; }}\n"
            f"  {100 * a / n + 0.01:.2f}%, {100 * b / n:.2f}% {{ background-position-y: 100%; }}\n"
            f"  {100 * b / n + 0.01:.2f}%, 100% {{ background-position-y: 0; }}\n"
            "}")


def ms_per_cell():
    return RUN_MS / (len(path_cells(ROUTE)) - 1)


def timed(waypoints):
    """[(ms, cell), ...] -> [(ms, cell), ...] for every cell, moving evenly between waypoints."""
    out = [waypoints[0]]
    for (t0, c0), (t1, c1) in zip(waypoints, waypoints[1:]):
        cells = path_cells([c0, c1])
        if len(cells) == 1:
            out.append((t1, c1))
            continue
        for k, c in enumerate(cells[1:], 1):
            out.append((t0 + (t1 - t0) * k / (len(cells) - 1), c))
    return out


def timed_keyframes(name, points):
    end = points[-1][0]
    lines = [f"  {100 * t / end:.2f}% {{ {pct(c)} }}" for t, c in points]
    return f"/* {end:.0f} ms */\n@keyframes {name} {{\n" + "\n".join(lines) + "\n}"


# The trap (an enemy took his last life). Times in ms from the start of the scene.
AT_EXIT_FRONT = (7, 2)          # where he stops, the exit right above him
CORNER = (2, 1)                 # the dead end he flees into
FLEE_AT, FLEE_CELL_MS = 4300, 160
# One steps out of the exit, one comes along the corridor from the right, and the one that chased
# him comes up behind: all three follow him in, nearest first.
BLOCKER_OUT_AT, BLOCKER_IN_AT = 3900, 4200
LURKER_AT, LURKER_WAIT = 4100, (9, 2)
FOLLOW_CELL_MS = 170


def trap_points():
    """The chaser is on his heels and follows him in first; the one from the exit, then the one from
    the right, come in behind it."""
    per = ms_per_cell()
    route = path_cells(ROUTE)
    stop = route.index(AT_EXIT_FRONT)
    hero = [(i * per, c) for i, c in enumerate(route[: stop + 1])]
    hero += timed([(FLEE_AT, AT_EXIT_FRONT), (FLEE_AT + 5 * FLEE_CELL_MS, (2, 2)),
                   (FLEE_AT + 6 * FLEE_CELL_MS, CORNER)])
    f = FOLLOW_CELL_MS
    behind = CHASE_DELAY_MS + (stop - 1) * per          # up his route to just behind (7, 2)
    chase_in = max(behind, FLEE_AT) + f                 # into (7, 2) once he has fled it
    chaser = [(0, route[0])] + [(CHASE_DELAY_MS + i * per, c) for i, c in enumerate(route[:stop])]
    chaser += timed([(behind, route[stop - 1]), (chase_in, AT_EXIT_FRONT), (chase_in + 5 * f, (2, 2))])[1:]
    block_in = chase_in + 2 * f                         # into (7, 2) two cells behind the chaser
    blocker = [(0, EXIT), (BLOCKER_OUT_AT, EXIT), (BLOCKER_IN_AT, (7, 1)), (block_in - f, (7, 1))]
    blocker += timed([(block_in, AT_EXIT_FRONT), (block_in + 4 * f, (3, 2))])
    lurk_in = block_in + 2 * f
    lurker = timed([(0, (12, 2)), (LURKER_AT, (12, 2)), (LURKER_AT + 600, LURKER_WAIT), (lurk_in - 2 * f, LURKER_WAIT),
                    (lurk_in, AT_EXIT_FRONT), (lurk_in + 3 * f, (4, 2))])
    return hero, blocker, timed(chaser), lurker


# The well (a well took his last life): the same enemy steps out of the exit, he jumps, backs away
# from it down the corridor and drops into a well he never saw.
WELL = (4, 2)
BACK_AT, FALL_AT = 4450, 5350
PEER_AT, PEER_CELL_MS = 5900, 200


def well_points():
    per = ms_per_cell()
    route = path_cells(ROUTE)
    stop = route.index(AT_EXIT_FRONT)
    hero = [(i * per, c) for i, c in enumerate(route[: stop + 1])]
    hero += timed([(BACK_AT, AT_EXIT_FRONT), (FALL_AT, WELL)])
    # It comes after him and stops beside the well.
    beside = (WELL[0] + 1, WELL[1])
    enemy = timed([(0, EXIT), (BLOCKER_OUT_AT, EXIT), (BLOCKER_IN_AT, (7, 1)), (PEER_AT, (7, 1)),
                   (PEER_AT + PEER_CELL_MS, AT_EXIT_FRONT),
                   (PEER_AT + PEER_CELL_MS * (1 + AT_EXIT_FRONT[0] - beside[0]), beside)])
    return hero, enemy


if __name__ == "__main__":
    print("\n".join(MAZE))
    build_maze()
    build_hero()
    build_enemy()
    cells = path_cells(ROUTE)
    camera, world_cqh = camera_keyframes(ROUTE)
    print(f"route: {len(cells) - 1} cells in {RUN_MS} ms; world is {world_cqh:.2f}cqh high")
    print(run_keyframes("maze-run", ROUTE))
    print(camera)
    print(facing_keyframes(ROUTE))
    hero, blocker, chaser, lurker = trap_points()
    for name, pts in (("trap-run", hero), ("trap-blocker", blocker), ("trap-chaser", chaser), ("trap-lurker", lurker)):
        print(timed_keyframes(name, pts))
    hero, enemy = well_points()
    print(timed_keyframes("well-run", hero))
    print(timed_keyframes("well-enemy", enemy))
