"""
Bakes the maze tile atlas the board draws with, from the sprite sheet next to this script.

    python tools/sprites/bake.py            (run from client/; needs Pillow)

Reads  tools/sprites/walls-floor.png  (the artist's sheet, 16 px grid)
Writes public/sprites/maze-tiles.png  (8 x 6 tiles of 32 px; the board's CSS and maze-tiles.ts
                                        rely on this layout, so change all three together)

Row 0:  0 floor  1 floor (darker)  2 well  3 loophole  4 entrance (wooden door)  5 exit (open arch)
        6 unused  7 empty (the "no overlay" tile)
Rows 1-5: walls. Column = N*4 + E*2 + W, where a bit is 1 when that neighbour is also a wall.
        Row 1: the cell to the south is a wall, so the whole tile is the wall's top.
        Rows 2-5: the cell to the south is open, so the bottom half shows the brick face.
        The face's own ends are drawn closed (row 2: neither end, 3: west end, 4: east end,
        5: both ends) where the neighbour on that side shows no face to join.
"""

from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SHEET = HERE / "walls-floor.png"
OUT = HERE.parent.parent / "public" / "sprites" / "maze-tiles.png"

T = 32  # one maze cell
Q = 8  # the wall pieces are cut in 8 px slices

# Where things are on the sheet (x, y of the top-left corner).
FLOOR = (112, 208)
FLOOR_DARK = (144, 208)
WELL = (144, 160)
LOOPHOLE = (48, 192)
EXIT_ARCH = (96, 403)  # 32 x 40: the arch has an 8 px frame above the cell
ENTRANCE_DOOR = (160, 403)

# The free-standing wall block at (16, 16): its top surface is y 16-56, its brick face y 56-96.
WALL_X = {"rim_w": 16, "in_1": 32, "in_2": 40, "rim_e": 56}
WALL_TOP_RIM_Y = 16  # the top surface's north rim
WALL_TOP_IN_Y = 32  # plain top surface
WALL_TOP_LOW_Y = 48  # the top surface's last row, where it meets the face
FACE_HIGH_Y = 56  # the face's upper row, with its lit capstones
FACE_LOW_Y = 88  # the face's lowest row, with its bottom outline and shadow


def piece(sheet, x, y, w=Q, h=Q):
    return sheet.crop((x, y, x + w, y + h))


def wall_tile(sheet, n, e, w, south_open, close_w, close_e):
    tile = Image.new("RGBA", (T, T))
    top_rows = 2 if south_open else 4
    for bx in range(4):
        if bx == 0:
            sx = WALL_X["in_1"] if w else WALL_X["rim_w"]
        elif bx == 3:
            sx = WALL_X["in_2"] if e else WALL_X["rim_e"]
        else:
            sx = WALL_X["in_1"] if bx == 1 else WALL_X["in_2"]
        for by in range(top_rows):
            if by == 0 and not n:
                sy = WALL_TOP_RIM_Y
            elif south_open and by == top_rows - 1:
                sy = WALL_TOP_LOW_Y
            else:
                sy = WALL_TOP_IN_Y
            tile.alpha_composite(piece(sheet, sx, sy), (bx * Q, by * Q))
        if south_open:
            fx = sx
            if bx == 0:
                fx = WALL_X["rim_w"] if close_w else WALL_X["in_1"]
            elif bx == 3:
                fx = WALL_X["rim_e"] if close_e else WALL_X["in_2"]
            tile.alpha_composite(piece(sheet, fx, FACE_HIGH_Y), (bx * Q, 2 * Q))
            tile.alpha_composite(piece(sheet, fx, FACE_LOW_Y), (bx * Q, 3 * Q))
    return tile


def door_tile(sheet, xy):
    # The doorway is 40 px tall; its bottom 32 px hold the arch, which is what a cell can show.
    x, y = xy
    return piece(sheet, x, y + 8, T, T)


def main():
    sheet = Image.open(SHEET).convert("RGBA")
    atlas = Image.new("RGBA", (8 * T, 6 * T))

    row0 = [
        piece(sheet, *FLOOR, T, T),
        piece(sheet, *FLOOR_DARK, T, T),
        piece(sheet, *WELL, T, T),
        piece(sheet, *LOOPHOLE, T, T),
        door_tile(sheet, ENTRANCE_DOOR),
        door_tile(sheet, EXIT_ARCH),
    ]
    for i, tile in enumerate(row0):
        atlas.alpha_composite(tile, (i * T, 0))

    for col in range(8):
        n, e, w = bool(col & 4), bool(col & 2), bool(col & 1)
        atlas.alpha_composite(wall_tile(sheet, n, e, w, False, False, False), (col * T, T))
        for i, (cw, ce) in enumerate([(False, False), (True, False), (False, True), (True, True)]):
            tile = wall_tile(sheet, n, e, w, True, cw or not w, ce or not e)
            atlas.alpha_composite(tile, (col * T, (2 + i) * T))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
