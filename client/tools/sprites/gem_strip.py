"""
Turns the gem's animated GIF into a strip of frames the board can step through with CSS.

    python tools/sprites/gem_strip.py      (run from client/; needs Pillow)

Reads  tools/sprites/gem.gif            (32 x 32 frames: a glint sweeps over the gem, then it rests)
Writes public/sprites/gem-sparkle.png   (the frames side by side, left to right)

The board's CSS (maze-board.component.css, @keyframes gem-sparkle) plays the strip and must agree
with it: the number of frames and how long each one shows. The script prints both; after the GIF
changes, run it again and update the keyframes if they differ.
"""

from pathlib import Path

from PIL import Image, ImageSequence

HERE = Path(__file__).resolve().parent
GIF = HERE / "gem.gif"
OUT = HERE.parent.parent / "public" / "sprites" / "gem-sparkle.png"


def main():
    gif = Image.open(GIF)
    frames = [frame.convert("RGBA") for frame in ImageSequence.Iterator(gif)]
    durations = [frame.info.get("duration", 100) for frame in ImageSequence.Iterator(gif)]
    width, height = gif.size
    strip = Image.new("RGBA", (width * len(frames), height))
    for i, frame in enumerate(frames):
        strip.alpha_composite(frame, (i * width, 0))
    strip.save(OUT)
    print(f"wrote {OUT}: {len(frames)} frames of {width} x {height}, durations (ms) {durations}")


if __name__ == "__main__":
    main()
