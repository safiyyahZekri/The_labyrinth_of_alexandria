"""
Cuts the swirl of the loophole tile out of the maze atlas, so the board can spin it.

    python tools/sprites/loophole_swirl.py      (run from client/; needs Pillow)

Reads  public/sprites/maze-tiles.png       (the loophole is column 3 of row 0)
Writes public/sprites/loophole-swirl.png   (32 x 32: the round middle of that tile, transparent
                                            outside it)

The board lays this sprite over every loophole cell and rotates it (maze-board.component.css).
Because the cut-out is a disc centred on the tile, it covers the tile's own swirl at every angle,
so only the swirl seems to turn while the stone ring around it stays still. Run this again after
the loophole tile in the atlas changes.
"""

from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ATLAS = HERE.parent.parent / "public" / "sprites" / "maze-tiles.png"
OUT = HERE.parent.parent / "public" / "sprites" / "loophole-swirl.png"

T = 32  # one tile
LOOPHOLE = (3, 0)  # its column and row in the atlas
RADIUS = 10.6  # reaches the swirl's outer arm but stops inside the stone ring


def main():
    atlas = Image.open(ATLAS).convert("RGBA")
    col, row = LOOPHOLE
    tile = atlas.crop((col * T, row * T, col * T + T, row * T + T))
    swirl = Image.new("RGBA", (T, T))
    centre = T / 2
    for y in range(T):
        for x in range(T):
            if (x + 0.5 - centre) ** 2 + (y + 0.5 - centre) ** 2 <= RADIUS**2:
                swirl.putpixel((x, y), tile.getpixel((x, y)))
    swirl.save(OUT)
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
