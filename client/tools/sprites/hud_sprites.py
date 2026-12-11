"""
Draws the HUD's pixel-art sprites, in the board's "Torchlit Catacomb" palette.

    python tools/sprites/hud_sprites.py      (run from client/; needs Pillow)

Writes into public/sprites/ (transparent PNGs, 16 px grid like the maze sheet; the CSS shows them
at 2x or more with image-rendering: pixelated, so they stay sharp):
    hud-heart.png           32 x 16   two frames: 0 a life (red heart), 1 a lost life (dark heart)
    hud-compass-dial.png    32 x 32   gold frame, dark face, red north mark, light ticks E / S / W
    hud-compass-needle.png  32 x 32   needle pointing up, pivot in the centre of the canvas, so
                                      CSS can rotate it by the bearing around its middle
    hud-icons.png           64 x 16   four icons: 0 pause, 1 resume (play), 2 restart, 3 quit

The hearts and compass follow the design references the team chose (a row of red hearts that turn
dark when a life is lost; a gold compass with a green needle). The art is drawn here as data, so changing a
colour or a pixel means editing this file and running it again.
"""

import math
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parent.parent.parent / "public" / "sprites"

CLEAR = (0, 0, 0, 0)
PALETTE = {
    ".": CLEAR,
    "k": (15, 12, 20, 255),      # void: outer outline
    "r": (200, 40, 58, 255),     # red
    "R": (255, 90, 90, 255),     # bright red
    "d": (122, 21, 34, 255),     # dark red
    "w": (255, 222, 222, 255),   # shine
    "m": (66, 18, 30, 255),      # lost heart: dark red
    "E": (86, 26, 40, 255),      # lost heart, lit side
    "e": (40, 11, 20, 255),      # lost heart, shadow
    "M": (120, 48, 62, 255),     # lost heart, faint shine
    "l": (241, 230, 200, 255),   # linen (icons)
}

# A 12 x 9 heart; outline, shading and shine are added around and inside it by heart().
HEART_MASK = [
    ".xxxx..xxxx.",
    "xxxxxxxxxxxx",
    "xxxxxxxxxxxx",
    "xxxxxxxxxxxx",
    ".xxxxxxxxxx.",
    "..xxxxxxxx..",
    "...xxxxxx...",
    "....xxxx....",
    ".....xx.....",
]


def heart(empty):
    """
    One 16 x 16 heart for the row of lives: a dark outline around the heart, red with light from
    the top left while the life is there, dark red once it is lost.
    """
    img = Image.new("RGBA", (16, 16), CLEAR)
    inside = {(x + 2, y + 3) for y, row in enumerate(HEART_MASK) for x, c in enumerate(row) if c == "x"}

    def near(cells, x, y):
        return any((x + dx, y + dy) in cells for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    outline = {(x, y) for x in range(16) for y in range(16) if (x, y) not in inside and near(inside, x, y)}
    for x, y in outline:
        img.putpixel((x, y), PALETTE["k"])
    for x, y in inside:
        edge = (x + 1, y) not in inside or (x, y + 1) not in inside   # bottom-right edge: shadow
        if empty:
            colour = "e" if edge else "E" if x + y < 11 else "m"
        else:
            colour = "d" if edge else "R" if x + y < 11 else "r"
        img.putpixel((x, y), PALETTE[colour])
    shine = ((4, 4), (5, 4), (4, 5))
    for p in shine:
        img.putpixel(p, PALETTE["M" if empty else "w"])
    return img


def rounded(x, y, inset, radius, size=32):
    """True if pixel (x, y) lies inside a rounded square, `inset` px in from the canvas edge."""
    lo, hi = inset, size - 1 - inset
    r = max(1, radius - inset)
    cx = min(max(x, lo + r), hi - r)
    cy = min(max(y, lo + r), hi - r)
    return lo <= x <= hi and lo <= y <= hi and (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5


def compass_dial():
    gold, gold_light, gold_dark = (232, 179, 58, 255), (255, 216, 107, 255), (168, 111, 29, 255)
    face, face_light = (20, 17, 28, 255), (34, 29, 46, 255)
    red, tick = (217, 67, 59, 255), (207, 200, 220, 255)
    img = Image.new("RGBA", (32, 32), CLEAR)
    for y in range(32):
        for x in range(32):
            if rounded(x, y, 5, 9):
                img.putpixel((x, y), face_light if rounded(x, y, 6, 9) is False else face)
            elif rounded(x, y, 2, 9):
                light = x + y < 26 and not rounded(x, y, 3, 9)
                dark = x + y > 36 and not rounded(x, y, 3, 9)
                img.putpixel((x, y), gold_light if light else gold_dark if dark else gold)
            elif rounded(x, y, 1, 9):
                img.putpixel((x, y), PALETTE["k"])
    for y in (6, 7, 8):  # red north mark
        for x in (15, 16):
            img.putpixel((x, y), red)
    for x, y in ((23, 15), (24, 15), (23, 16), (24, 16),     # east
                 (15, 23), (16, 23), (15, 24), (16, 24),     # south
                 (7, 15), (8, 15), (7, 16), (8, 16)):        # west
        img.putpixel((x, y), tick)
    return img


def compass_needle():
    green, green_dark = (78, 224, 122, 255), (31, 138, 76, 255)
    grey, grey_dark = (150, 144, 166, 255), (88, 82, 104, 255)
    gold, gold_light = (232, 179, 58, 255), (255, 216, 107, 255)
    img = Image.new("RGBA", (32, 32), CLEAR)
    for y in range(9, 16):        # north half: green, pointing up
        img.putpixel((15, y), green)
        img.putpixel((16, y), green_dark)
    img.putpixel((15, 8), green)  # sharp tip
    for y in range(16, 23):       # south half: grey
        img.putpixel((15, y), grey)
        img.putpixel((16, y), grey_dark)
    for x, y in ((14, 14), (15, 14), (16, 14), (17, 14), (14, 17), (15, 17), (16, 17), (17, 17),
                 (14, 15), (14, 16), (17, 15), (17, 16)):
        img.putpixel((x, y), PALETTE["k"])
    for x, y in ((15, 15), (16, 15), (15, 16), (16, 16)):   # pivot
        img.putpixel((x, y), gold_light if (x, y) == (15, 15) else gold)
    return img


ICONS = [
    # pause
    [
        "................",
        "................",
        "...kkkk..kkkk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kllk..kllk...",
        "...kkkk..kkkk...",
        "................",
        "................",
    ],
    # resume (play)
    [
        "................",
        "................",
        "....kk..........",
        "....klk.........",
        "....kllk........",
        "....klllk.......",
        "....kllllk......",
        "....klllllk.....",
        "....klllllk.....",
        "....kllllk......",
        "....klllk.......",
        "....kllk........",
        "....klk.........",
        "....kk..........",
        "................",
        "................",
    ],
]


def restart_icon():
    """A ring with a gap at the top right and an arrow head at the gap: 'go round again'."""
    img = Image.new("RGBA", (16, 16), CLEAR)
    cx, cy = 7.5, 8.5
    ring = set()
    for y in range(16):
        for x in range(16):
            dx, dy = x - cx, y - cy
            angle = math.degrees(math.atan2(-dy, dx))  # 0 = east, 90 = north
            # a 2 px ring, open between the top and the right side
            if 3.5 <= math.hypot(dx, dy) <= 5.5 and not (15 < angle < 90):
                ring.add((x, y))
    # Arrow head where the ring ends at the top, pointing right: clockwise there.
    head = {(8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 6), (8, 7),
            (9, 2), (9, 3), (9, 4), (9, 5), (9, 6),
            (10, 3), (10, 4), (10, 5),
            (11, 4)}
    shape = ring | head
    for x in range(16):
        for y in range(16):
            if (x, y) not in shape and any((x + dx, y + dy) in shape
                                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                img.putpixel((x, y), PALETTE["k"])
    for p in shape:
        img.putpixel(p, PALETTE["l"])
    return img


def quit_icon():
    """A 2 px wide cross: 'leave the game'."""
    img = Image.new("RGBA", (16, 16), CLEAR)
    # One diagonal from the top left, 2 px wide, then the same mirrored left to right.
    diagonal = {(x, y) for x in range(3, 13) for y in range(3, 13) if x - y in (0, 1)}
    shape = diagonal | {(15 - x, y) for x, y in diagonal}
    for x in range(16):
        for y in range(16):
            if (x, y) not in shape and any((x + dx, y + dy) in shape
                                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                img.putpixel((x, y), PALETTE["k"])
    for p in shape:
        img.putpixel(p, PALETTE["l"])
    return img


def from_rows(rows):
    img = Image.new("RGBA", (16, 16), CLEAR)
    for y, row in enumerate(rows):
        assert len(row) == 16, row
        for x, c in enumerate(row):
            img.putpixel((x, y), PALETTE[c])
    return img


def strip(frames):
    w, h = frames[0].size
    out = Image.new("RGBA", (w * len(frames), h), CLEAR)
    for i, f in enumerate(frames):
        out.paste(f, (i * w, 0))
    return out


def preview(img):
    """Prints a frame as text, to check the drawing without an image viewer."""
    for y in range(img.height):
        print("".join("#" if img.getpixel((x, y))[3] else "." for x in range(img.width)))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    strip([heart(False), heart(True)]).save(OUT / "hud-heart.png")
    compass_dial().save(OUT / "hud-compass-dial.png")
    compass_needle().save(OUT / "hud-compass-needle.png")
    strip([from_rows(ICONS[0]), from_rows(ICONS[1]), restart_icon(), quit_icon()]).save(OUT / "hud-icons.png")
    print("wrote", ", ".join(p.name for p in sorted(OUT.glob("hud-*.png"))))


if __name__ == "__main__":
    main()
