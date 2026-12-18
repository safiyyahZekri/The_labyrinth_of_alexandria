"""Makes public/favicon.ico from the enemy's first front-facing idle frame.

Run from client/:  python tools/sprites/favicon.py
"""
from pathlib import Path

from PIL import Image

CLIENT = Path(__file__).resolve().parents[2]
SHEET = CLIENT / "public" / "sprites" / "enemy-ghost.png"
OUT = CLIENT / "public" / "favicon.ico"
FRAME = 32  # enemy-ghost.json: frame_size 32 x 32; row 0 is idle_front

frame = Image.open(SHEET).convert("RGBA").crop((0, 0, FRAME, FRAME))
frame = frame.crop(frame.getbbox())  # drop the empty margin around the figure

# Centre it on a transparent square, one pixel of air on each side.
side = max(frame.size) + 2
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(frame, ((side - frame.width) // 2, (side - frame.height) // 2))

# Scale with nearest-neighbour so the pixel art stays sharp at every icon size.
sizes = [16, 32, 48, 64, 128, 256]
images = [square.resize((s, s), Image.NEAREST) for s in sizes]
images[-1].save(OUT, sizes=[(s, s) for s in sizes], append_images=images[:-1])
print(f"wrote {OUT.relative_to(CLIENT)} from a {frame.width}x{frame.height} frame")
