"""
Draws the win screen's escape scene: the dungeon the hero ran out of, and the hero's frames.

    python tools/sprites/escape-scene.py            (run from client/; needs Pillow)

Reads  public/sprites/hero.png                  (6 frames of 32x32: the hero with a flickering torch)
       public/sprites/maze-tiles.png            (only for its colours, so the dungeon matches the board)
Writes public/backgrounds/escape-dungeon.png    (480x270, shown at any size with crisp pixels)
       public/sprites/escape-steel-door.png     (the steel door that slams shut in the doorway)
       public/sprites/escape-fire.png           (4 frames of fire filling the doorway)
       public/backgrounds/escape-clouds.png     (storm clouds, only over the sky, so they pass behind the hall)
       public/backgrounds/escape-bolts.png      (3 lightning bolts, stacked 480x270 layers, also behind the hall)
       public/sprites/stat-feet.png, stat-skull.png   (16x16 icons for the Turns and Times died stats)
       public/sprites/stat-gem-bloody.png       (the board's gem.png smeared with blood, for the loss screen)
       public/sprites/escape-eye.png            (7 frames of the hall's eye, 19x19 at 371,57: watching, then mad)
       public/sprites/escape-blood-moon.png     (the moon turned red, 31x31, laid over the moon at 213,21)
       public/sprites/hero-escape.png           (4x4 frames of 32x32, see ROWS below)
       public/sprites/hero-escape-lost.png      (the same, disheveled; row 3 is relief and being grabbed)
       public/sprites/escape-torch.png          (the torch he drops when the magic seizes him)

Every frame is built from the original hero so the face, sweater and torch stay the same; only the
legs, arms, head and mouth change per pose. The seed is fixed, so running it again gives the same art.
"""

import math
import re
import random
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
CLIENT = HERE.parent.parent
HERO_IN = CLIENT / "public" / "sprites" / "hero.png"
HERO_OUT = CLIENT / "public" / "sprites" / "hero-escape.png"
HERO_LOST_OUT = CLIENT / "public" / "sprites" / "hero-escape-lost.png"
TORCH_OUT = CLIENT / "public" / "sprites" / "escape-torch.png"
BG_OUT = CLIENT / "public" / "backgrounds" / "escape-dungeon.png"
DOOR_OUT = CLIENT / "public" / "sprites" / "escape-steel-door.png"
FIRE_OUT = CLIENT / "public" / "sprites" / "escape-fire.png"
CLOUDS_OUT = CLIENT / "public" / "backgrounds" / "escape-clouds.png"
BOLTS_OUT = CLIENT / "public" / "backgrounds" / "escape-bolts.png"
FEET_OUT = CLIENT / "public" / "sprites" / "stat-feet.png"
SKULL_OUT = CLIENT / "public" / "sprites" / "stat-skull.png"
GEM_IN = CLIENT / "public" / "sprites" / "gem.png"
GEM_BLOODY_OUT = CLIENT / "public" / "sprites" / "stat-gem-bloody.png"
RED_MOON_OUT = CLIENT / "public" / "sprites" / "escape-blood-moon.png"
EYE_OUT = CLIENT / "public" / "sprites" / "escape-eye.png"

T = 32
# Rows of hero-escape.png, 4 frames each.
#   0 run towards the camera     1 run while looking back over the shoulder
#   2 hands on knees, panting (frames 0-1), standing up surprised (2-3)
#   3 celebrate: crouch, jump with a thumbs-up, top of the jump, land
ROWS = 4


def hexc(s, a=255):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


CLEAR = (0, 0, 0, 0)

# The hero's colours (taken from hero.png).
HAIR_D, HAIR, HAIR_L = hexc("2c1409"), hexc("402010"), hexc("6a3921")
SKIN, SKIN_S, SKIN_D = hexc("efd2c4"), hexc("dbbba6"), hexc("c7a289")
EYE_W, EYE = hexc("dcdcdc"), hexc("2c1409")
SW_O, SW_D, SW, SW_L = hexc("090938"), hexc("0b0b49"), hexc("121261"), hexc("121295")
P_O, P, P_S, P_E, SHOE = hexc("000000"), hexc("262626"), hexc("3e3e3e"), hexc("202020"), hexc("2c2c2c")
MOUTH, MOUTH_IN, BLUSH = hexc("7a2e2e"), hexc("b8454a"), hexc("eaa696")
SWEAT = hexc("9fd6ff")


def blank():
    return Image.new("RGBA", (T, T), CLEAR)


def paste_region(dst, src, box, dx=0, dy=0):
    """Copies the opaque pixels of box (x0, y0, x1, y1) from src into dst, moved by (dx, dy)."""
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            p = src.getpixel((x, y))
            nx, ny = x + dx, y + dy
            if p[3] and 0 <= nx < T and 0 <= ny < T:
                dst.putpixel((nx, ny), p)


def put(img, x, y, c):
    if 0 <= x < T and 0 <= y < T:
        img.putpixel((x, y), c)


def row(img, x, y, colours):
    for i, c in enumerate(colours):
        if c is not None:
            put(img, x + i, y, c)


# ---- Parts of the original sprite (frame 0 of hero.png) ----
#   head        x10-21, rows 0-10
#   body        x11-20, rows 11-21
#   left arm    x7-10,  rows 11-24 (hand at row 24)
#   right arm   x21-26, rows 11-19, holding the torch (x22-31, rows 0-10)
#   hips        x11-21, rows 22-24; legs x11-15 and x17-21, rows 25-31
HEAD = (10, 0, 22, 11)
BODY = (11, 11, 21, 22)
RIGHT_ARM = (21, 11, 27, 20)
TORCH = (22, 0, 32, 11)
HIPS = (11, 22, 22, 25)


def leg(img, x, top, bottom):
    """A straight leg from row top down to the shoe on row bottom."""
    for y in range(top, bottom):
        row(img, x, y, [P_O, P, P, P_S, P_E])
    row(img, x, bottom, [P_O, SHOE, SHOE, P_S, P_O])


def lifted_leg(img, x, top, foot):
    """A leg swinging towards the camera: short, with the sole of the shoe showing at row foot."""
    for y in range(top, foot):
        row(img, x, y, [P_O, P, P, P_S, P_E])
    row(img, x - 1, foot, [P_O, SHOE, SHOE, SHOE, SHOE, SHOE, P_O])
    row(img, x - 1, foot + 1, [None, P_O, P_O, P_O, P_O, P_O, None])


def left_arm(img, src, hand_row, dy=0):
    """The left arm hanging, cut short so the hand sits on hand_row (it swings while running)."""
    length = hand_row - 2 - (12 + dy)
    for i in range(max(length, 0)):
        for x in range(7, 11):
            p = src.getpixel((x, 12 + min(i, 8)))
            if p[3]:
                put(img, x, 12 + dy + i, p)
    row(img, 7, hand_row - 1, [SW_O, SW_O, SW_O])
    row(img, 7, hand_row, [SKIN_S, SKIN_S, SKIN_S])


def pumped_left_arm(img, src, dy=0):
    """The left arm bent and pumped up while running: the fist comes up in front of the chest."""
    for i in range(4):
        for x in range(7, 11):
            p = src.getpixel((x, 12 + i))
            if p[3]:
                put(img, x, 12 + dy + i, p)
    row(img, 7, 16 + dy, [SW_O, SW, SW_D, SW_O])
    row(img, 8, 17 + dy, [SW_O, SW_O, SW_O])
    row(img, 8, 18 + dy, [SKIN_S, SKIN, SKIN, SKIN_S])
    row(img, 8, 19 + dy, [SKIN_D, SKIN_S, SKIN_S, SKIN_D])


def thumbs_up(img, x, y):
    """A fist with the thumb up; (x, y) is the fist's top-left. The sleeve runs down to the shoulder."""
    put(img, x + 2, y - 3, SKIN)
    put(img, x + 2, y - 2, SKIN)
    put(img, x + 1, y - 2, SKIN_S)
    row(img, x, y - 1, [SKIN_D, SKIN, SKIN, SKIN, SKIN_S])
    row(img, x, y, [SKIN_S, SKIN, SKIN, SKIN, SKIN_D])
    row(img, x, y + 1, [SKIN_D, SKIN_S, SKIN_D, SKIN_S, SKIN_D])
    row(img, x, y + 2, [None, SW_O, SW_O, SW_O, SW_O])
    for yy in range(y + 3, 15):
        row(img, x + 1, yy, [SW_O, SW, SW_L, SW_D])
    # The shoulder, joining the raised arm to the body.
    for yy in range(12, 17):
        row(img, x + 4, yy, [SW_D, SW, SW, SW_D, SW_O][: 11 - (x + 4)] if x + 4 < 11 else [])
    row(img, x + 1, 15, [SW_O, SW_O, SW_O, SW_O])


def smile(img, dy=0, open_mouth=False):
    put(img, 14, 8 + dy, MOUTH)
    put(img, 17, 8 + dy, MOUTH)
    put(img, 15, 9 + dy, MOUTH)
    put(img, 16, 9 + dy, MOUTH)
    if open_mouth:
        put(img, 15, 8 + dy, MOUTH_IN)
        put(img, 16, 8 + dy, MOUTH_IN)
    put(img, 12, 8 + dy, BLUSH)
    put(img, 19, 8 + dy, BLUSH)


def happy_eyes(img, dy=0):
    """Eyes squeezed shut with joy: little arches."""
    for x in (13, 14, 17, 18):
        put(img, x, 6 + dy, SKIN)
        put(img, x, 7 + dy, SKIN)
    for x0 in (13, 17):
        put(img, x0, 7 + dy, EYE)
        put(img, x0 + 1, 6 + dy, EYE)
        put(img, x0 + 2 if x0 == 17 else x0 - 1, 7 + dy, None or EYE)


def panting_face(img, dy=0, wide=False):
    """Tired eyes (half shut) and an open mouth."""
    for x in (13, 14, 17, 18):
        put(img, x, 6 + dy, SKIN_S)
        put(img, x, 7 + dy, EYE)
    put(img, 15, 8 + dy, MOUTH)
    put(img, 16, 8 + dy, MOUTH)
    if wide:
        put(img, 15, 9 + dy, MOUTH)
        put(img, 16, 9 + dy, MOUTH)


def surprised_face(img):
    put(img, 15, 8, MOUTH)
    put(img, 16, 8, MOUTH)
    put(img, 15, 9, MOUTH_IN)
    put(img, 16, 9, MOUTH_IN)


def back_head(img, src, dy=0):
    """The head turned to look back over the shoulder: mostly hair, a sliver of face on the right."""
    for y in range(0, 11):
        for x in range(10, 22):
            p = src.getpixel((x, y))
            if not p[3]:
                continue
            if y <= 7:
                # Light from the top right; darker towards the left edge and the nape.
                if x == 10 or y == 0 and x < 14:
                    c = HAIR_D
                elif (y == 1 and 15 <= x <= 19) or (y == 2 and 17 <= x <= 19):
                    c = HAIR_L
                elif y >= 6 and x < 15:
                    c = hexc("2f190e")
                else:
                    c = HAIR
            elif y == 8:
                c = HAIR_D if x < 19 else SKIN_D
            else:
                c = SKIN_S if 13 <= x <= 18 else p
            put(img, x, y + dy, c)
    for y in range(4, 9):
        put(img, 20, y + dy, SKIN_S if y != 5 else SKIN)
        put(img, 21, y + dy, SKIN_D if y in (4, 8) else SKIN)
    put(img, 21, 5 + dy, EYE)
    put(img, 19, 6 + dy, SKIN_D)


def upper_body(img, src, dy=0, head=True, right=True):
    if head:
        paste_region(img, src, HEAD, 0, dy)
    paste_region(img, src, BODY, 0, dy)
    paste_region(img, src, HIPS, 0, dy)
    if right:
        paste_region(img, src, RIGHT_ARM, 0, dy)
        paste_region(img, src, TORCH, 0, dy)


def run_frame(src, i, look_back):
    """Running at the camera: 0 left knee up, 1 passing, 2 right knee up, 3 passing."""
    img = blank()
    bob = -1 if i % 2 else 0
    hips_bottom = 25 + bob
    if i == 0:
        lifted_leg(img, 11, hips_bottom, 28)
        leg(img, 17, hips_bottom, 31)
    elif i == 2:
        leg(img, 11, hips_bottom, 31)
        lifted_leg(img, 17, hips_bottom, 28)
    else:
        leg(img, 11, hips_bottom, 31)
        leg(img, 17, hips_bottom, 30)
    # Arms swing against the legs: the torch arm rises when the left arm drops.
    torch_dy = {0: -2, 1: 0, 2: 3, 3: 1}[i]
    upper_body(img, src, bob, head=not look_back, right=False)
    paste_region(img, src, RIGHT_ARM, 0, bob + torch_dy)
    paste_region(img, src, TORCH, 0, bob + torch_dy)
    if i == 2:
        pumped_left_arm(img, src, bob)
    else:
        left_arm(img, src, {0: 24, 1: 22, 3: 22}[i] + bob, bob)
    if look_back:
        back_head(img, src, bob)
    return img


def crouch_frame(src, breath, surprised=False):
    """Bent over with both hands on the knees, catching breath. breath moves the body by 1 pixel."""
    img = blank()
    # Bent legs, knees out.
    for y in range(25, 31):
        k = 1 if 26 <= y <= 28 else 0
        row(img, 10 - k, y, [P_O, P, P, P_S, P_E])
        row(img, 18 + k, y, [P_O, P, P, P_S, P_E])
    row(img, 10, 31, [P_O, SHOE, SHOE, P_S, P_O])
    row(img, 18, 31, [P_O, SHOE, SHOE, P_S, P_O])
    for x in range(11, 22):
        put(img, x, 24, P_O if x in (11, 21) else P)
    d = 5 + breath
    # Back and shoulders, seen from the front over the lowered head.
    paste_region(img, src, (11, 12, 21, 20), 0, d + 1)
    for y in range(17 + breath, 27):
        row(img, 7, y, [SW_O, SW_D, SW, SW_O])
        row(img, 21, y, [SW_O, SW, SW_D, SW_O])
    # Hands on the knees.
    row(img, 7, 26, [SKIN_S, SKIN, SKIN, SKIN_S])
    row(img, 21, 26, [SKIN_S, SKIN, SKIN, SKIN_S])
    # The torch, held loosely, leaning out to the right.
    for j in range(6):
        put(img, 24 + j // 2, 25 - j, hexc("8a6452") if j % 2 else hexc("ac7c65"))
    paste_region(img, src, (23, 0, 31, 6), 1, 14)
    paste_region(img, src, HEAD, 0, d)
    panting_face(img, d, wide=breath == 1)
    put(img, 9, 3 + d, SWEAT)
    put(img, 9, 4 + d, SWEAT)
    put(img, 22, 2 + d + breath, SWEAT)
    return img


def stand_frame(src):
    img = blank()
    leg(img, 11, 25, 31)
    leg(img, 17, 25, 31)
    upper_body(img, src)
    left_arm(img, src, 24)
    surprised_face(img)
    return img


def cheer_frame(src, i):
    """0 crouch before the jump, 1 going up with the thumb up, 2 top of the jump, 3 landing."""
    img = blank()
    if i in (0, 3):
        d = 2
        for y in range(25 + d - 1, 31):
            k = 1 if y in (27, 28) else 0
            row(img, 11 - k, y, [P_O, P, P, P_S, P_E])
            row(img, 17 + k, y, [P_O, P, P, P_S, P_E])
        row(img, 11, 31, [P_O, SHOE, SHOE, P_S, P_O])
        row(img, 17, 31, [P_O, SHOE, SHOE, P_S, P_O])
        upper_body(img, src, d)
        left_arm(img, src, 22 + d, d)
        smile(img, d)
    else:
        if i == 1:
            leg(img, 11, 25, 30)
            leg(img, 17, 25, 30)
        else:  # knees tucked up at the top of the jump
            lifted_leg(img, 11, 25, 28)
            lifted_leg(img, 17, 25, 28)
        upper_body(img, src, 0)
        thumbs_up(img, 4, 6 if i == 2 else 7)
        smile(img, 0, open_mouth=True)
        if i == 2:
            happy_eyes(img)
    return img


def build_hero():
    strip = Image.open(HERO_IN).convert("RGBA")
    flames = [strip.crop((f * T, 0, f * T + T, T)) for f in range(6)]
    sheet = Image.new("RGBA", (4 * T, ROWS * T), CLEAR)
    frames = [
        [run_frame(flames[i], i, False) for i in range(4)],
        [run_frame(flames[(i + 2) % 6], i, True) for i in range(4)],
        [crouch_frame(flames[0], 0), crouch_frame(flames[3], 1), stand_frame(flames[1]), stand_frame(flames[4])],
        [cheer_frame(flames[i % 6], i) for i in range(4)],
    ]
    for r, frs in enumerate(frames):
        for c, fr in enumerate(frs):
            sheet.paste(fr, (c * T, r * T), fr)
    sheet.save(HERO_OUT)


# ---------------------------------------------------------------- the loss: disheveled hero

HAIRS = {HAIR_D, HAIR, HAIR_L, hexc("2f190e"), hexc("381b0d"), hexc("552b17"), hexc("6a3921"), hexc("775b39")}
SWEATER = {SW_O, SW_D, SW, SW_L, hexc("0f0f7e"), hexc("121295"), hexc("5e5595"), hexc("10104c"), hexc("817595")}
PANTS = {P, P_S, P_E, hexc("000000"), hexc("262626")}
SKINS = {SKIN, SKIN_S, SKIN_D, hexc("f2d8c9"), hexc("f6dcb9")}


# A few real tears in the sweater: a dark edge with skin showing through.
RIPS = {
    (8, 16): SW_O, (9, 17): SKIN_S, (9, 18): SW_O,          # left sleeve
    (13, 14): SW_O, (14, 15): SKIN_S, (15, 15): SKIN_S, (16, 16): SW_O,   # across the chest
    (17, 19): SW_O, (18, 19): SKIN_D, (18, 20): SW_O,       # low on the right
    (23, 15): SW_O, (24, 16): SKIN_S,                       # torch arm
}


def dishevel(frame):
    """
    Roughs up one frame of hero.png: hair sticking up, holes and a ripped hem in the sweater,
    a torn knee, dust on the clothes and dirt on the face. Done to the source frames, so every
    pose built from them is roughed up the same way.
    """
    img = frame.copy()
    src = frame.load()
    out = img.load()
    for y in range(T):
        for x in range(T):
            p = src[x, y]
            if not p[3]:
                continue
            k = hash((x * 7, y * 13)) % 29
            if p in HAIRS and y > 0 and not src[x, y - 1][3] and x % 3 == 1:
                out[x, y - 1] = HAIR  # tufts sticking up
                if x % 6 == 1 and y > 1:
                    out[x, y - 2] = HAIR_D
            elif p in SWEATER:
                if (x, y) in RIPS:
                    out[x, y] = RIPS[(x, y)]
                elif k in (3, 4):
                    out[x, y] = hexc("23224a")  # dust
                below = src[x, y + 1] if y + 1 < T else CLEAR
                if below in PANTS and x % 3 == 0:
                    out[x, y + 1] = SW_D  # ragged hem hanging down
            elif p in PANTS and 26 <= y <= 28 and x in (12, 13, 19):
                out[x, y] = SKIN_S  # torn knee
            elif p in PANTS and k in (6, 7):
                out[x, y] = hexc("4a4038")  # mud
            elif p in SKINS and k in (8, 9):
                out[x, y] = hexc("9c7a66")  # dirt
    # A scratch on the cheek.
    for x, y in ((18, 8), (19, 9)):
        if src[x, y][3]:
            out[x, y] = hexc("b0443c")
    return img


def relief_frame(src):
    """Standing, catching his breath with a tired, relieved smile: he thinks he made it."""
    img = stand_frame(src)
    for x in (13, 14, 17, 18):
        put(img, x, 6, SKIN_S)
        put(img, x, 7, EYE)
    for x in (15, 16):
        put(img, x, 8, SKIN)
        put(img, x, 9, SKIN)
    smile(img)
    return img


def grabbed_frame(src, i):
    """Seized by the magic: eyes wide, mouth open in a scream, arm flung up, body jerking, torch dropped."""
    img = blank()
    lean = (0, 1, -1)[i % 3]
    leg(img, 11, 25, 31)
    leg(img, 17, 25, 31)
    # He has dropped the torch: the right arm without it.
    upper_body(img, src, 0, head=False, right=False)
    paste_region(img, src, (21, 13, 27, 20))
    # The free arm flails up: an open hand, fingers spread.
    hand_y = (6, 9, 7)[i % 3]
    for yy in range(hand_y + 3, 15):
        row(img, 5, yy, [SW_O, SW, SW_L, SW_D])
    for yy in range(12, 17):
        row(img, 8, yy, [SW_D, SW, SW])
    row(img, 5, hand_y + 2, [SW_O, SW_O, SW_O, SW_O])
    row(img, 5, hand_y + 1, [SKIN_S, SKIN, SKIN, SKIN_S])
    row(img, 5, hand_y, [SKIN, None, SKIN, None])
    put(img, 4, hand_y + 1, SKIN)
    put(img, 9, hand_y, SKIN)
    paste_region(img, src, HEAD, lean, 0)
    # Terror: tiny pupils in wide eyes, a screaming mouth.
    for x0 in (13, 17):
        for xx in (x0, x0 + 1):
            put(img, xx + lean, 6, EYE_W)
            put(img, xx + lean, 7, EYE_W)
        put(img, x0 + (1 if x0 == 13 else 0) + lean, 7, EYE)
    for xx in (15, 16):
        put(img, xx + lean, 8, MOUTH)
        put(img, xx + lean, 9, MOUTH_IN)
    put(img, 14 + lean, 9, MOUTH)
    put(img, 17 + lean, 9, MOUTH)
    return img



def build_hero_lost():
    strip = Image.open(HERO_IN).convert("RGBA")
    flames = [dishevel(strip.crop((f * T, 0, f * T + T, T))) for f in range(6)]
    sheet = Image.new("RGBA", (4 * T, ROWS * T), CLEAR)
    frames = [
        [run_frame(flames[i], i, False) for i in range(4)],
        [run_frame(flames[(i + 2) % 6], i, True) for i in range(4)],
        [crouch_frame(flames[0], 0), crouch_frame(flames[3], 1), stand_frame(flames[1]), stand_frame(flames[4])],
        [relief_frame(flames[2])] + [grabbed_frame(flames[(i * 2) % 6], i) for i in range(3)],
    ]
    for r, frs in enumerate(frames):
        for c, fr in enumerate(frs):
            sheet.paste(fr, (c * T, r * T), fr)
    sheet.save(HERO_LOST_OUT)


# ---------------------------------------------------------------- background

# The picture is 640 wide: the win screen shows x 0-479 (VIEW_W), the loss screen x 140-619
# (LOST_VIEW_X), centred on the hall. Everything left of 480 is drawn exactly as before.
W, H = 640, 270
VIEW_W = 480
LOST_VIEW_X = 140
HORIZON = 150

# The hall stands on a rise at the right. Its door is at (DOOR_X, BASE); stairs run down to
# (STAIRS_X, STAIRS_BOTTOM) and from there a winding path comes towards the camera.
BASE = 128
DOOR_X = 380
STAIRS_BOTTOM = 168
STAIRS_X = 372
# The row the hero's feet stop on, at the end of the run.
END_Y = 243

SKY_TOP, SKY_LOW = hexc("0b0a12"), hexc("26243a")
WALL_TOP = hexc("1d1c2b")
MORTAR = hexc("29293e")
BRICKS = [hexc("3f3f53"), hexc("343446"), hexc("48485d"), hexc("3f3f53"), hexc("393a4e")]
BRICK_HI, BRICK_HI2 = hexc("57566d"), hexc("696584")
DARK = hexc("13121c")
FLOOR = [hexc("5f637a"), hexc("666b84"), hexc("585c72"), hexc("62677e")]
FLOOR_LINE = hexc("33354a")
WOOD = [hexc("664138"), hexc("784e3f"), hexc("8d5f45"), hexc("664138")]
WOOD_D = hexc("472d29")
ROCK = [hexc("24232f"), hexc("2b2a38"), hexc("312f40"), hexc("272635")]
ROCK_HI = hexc("44435a")
TREE = hexc("0c0b12")
CYAN, CYAN_L = hexc("3ee0e8"), hexc("bff7fa")
WARM, WARM_L = hexc("ffad3b"), hexc("ffde7b")


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c[:3]) + (255,)


def path_centre(y):
    """Middle of the winding path at row y (from the foot of the stairs to the bottom edge)."""
    t = (y - STAIRS_BOTTOM) / (H - STAIRS_BOTTOM)
    return STAIRS_X - 75 * t + 30 * math.sin(2.2 * math.pi * t)


def path_half(y):
    t = (y - STAIRS_BOTTOM) / (H - STAIRS_BOTTOM)
    return 22 + 62 * t ** 1.3


def hero_scale(y):
    """How big the hero is with feet on row y, relative to the end of the run (END_Y)."""
    return 0.3 + 0.7 * (y - BASE) / (END_Y - BASE)


def run_keyframes():
    """CSS keyframes for the run: down the stairs, then along the path, at an even pace on the ground."""
    pts = [(DOOR_X + (STAIRS_X - DOOR_X) * i / 8, BASE + (STAIRS_BOTTOM - BASE) * i / 8) for i in range(9)]
    pts += [(path_centre(y), y) for y in range(STAIRS_BOTTOM + 4, END_Y, 4)] + [(path_centre(END_Y), END_Y)]
    dist = [0.0]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dist.append(dist[-1] + math.hypot(x1 - x0, (y1 - y0) * 2) / hero_scale(y1))
    total = dist[-1]
    lines, last = [], -10.0
    for (x, y), d in zip(pts, dist):
        pct = 100 * d / total
        if pct - last < 6 and pct < 100:
            continue
        last = pct
        lines.append(f"  {pct:.0f}% {{ left: {100 * x / W:.1f}%; top: {100 * y / H:.1f}%; scale: {hero_scale(y):.2f}; }}")
    return "\n".join(lines)


def run_stops():
    """The run-out keyframes as numbers, rounded exactly as printed: (percent, left %, top %, scale)."""
    stops = []
    for line in run_keyframes().splitlines():
        nums = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", line)]
        stops.append(tuple(nums[:4]))
    return stops


def float_keyframes():
    """
    CSS keyframes for the magic carrying him back (float-path): the ground under him, from where
    he stood to the door, slowly at first, then faster and faster until the door swallows him.
    """
    stops = run_stops()

    def at_run(u):
        for (p0, x0, y0, s0), (p1, x1, y1, s1) in zip(stops, stops[1:]):
            if u * 100 <= p1:
                f = (u * 100 - p0) / (p1 - p0) if p1 > p0 else 0
                return x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, s0 + (s1 - s0) * f
        return stops[-1][1:]

    def brightness(u):
        return 0.2 + 0.5 * u / 0.07 if u < 0.07 else 0.7 + 0.3 * (u - 0.07) / 0.06 if u < 0.13 else 1.0

    lines = []
    for k in range(0, 101, 4):
        t = k / 100
        progress = 0.6 * t ** 2.2 + 0.4 * (1 - math.cos(math.pi * t)) / 2
        u = 1 - progress
        x, y, sc = at_run(u)
        b = brightness(u)
        extra = f" filter: brightness({b:.2f});" if b < 1 else " filter: none;"
        lines.append(f"  {k}% {{ left: {x:.2f}%; top: {y:.2f}%; scale: {sc:.3f};{extra} }}")
    return "@keyframes float-path {\n" + "\n".join(lines) + "\n}"

def build_background():
    rng = random.Random(1798)
    more = random.Random(1799)  # for the part right of VIEW_W, so the win view stays as it was
    img = Image.new("RGBA", (W, H), SKY_TOP)
    px = img.load()

    def fill(x0, y0, x1, y1, c):
        for y in range(max(0, y0), min(H, y1)):
            for x in range(max(0, x0), min(W, x1)):
                px[x, y] = c

    def bricks(x0, y0, x1, y1, seed, light=1.0):
        for y in range(max(0, y0), min(H, y1)):
            r = (y - y0) // 6
            off = (r % 2) * 6
            for x in range(max(0, x0), min(W, x1)):
                bx = (x - x0 + off)
                if (y - y0) % 6 == 5 or bx % 12 == 11:
                    c = MORTAR
                else:
                    c = BRICKS[hash((seed, r, bx // 12)) % len(BRICKS)]
                    if (y - y0) % 6 == 0:
                        c = BRICK_HI if hash((seed, r, bx // 12, 1)) % 3 else c
                px[x, y] = shade(c, light)

    def arch(cx, half, bottom, side_top, inside, ring=2, ring_c=BRICK_HI):
        """A pointed (gothic) arch: straight sides from bottom to side_top, then two curves meeting at a point."""
        rise = half * 1.3
        for y in range(int(side_top - rise - ring - 1), bottom):
            for x in range(cx - half - ring, cx + half + ring + 1):
                dx = abs(x - cx)
                if y >= side_top:
                    edge = half
                else:
                    k = (side_top - y) / rise
                    edge = half * (1 - k ** 1.6) if k <= 1 else -1
                if dx < edge:
                    c = inside(x, y) if callable(inside) else inside
                    if c is not None:
                        px[x, y] = c
                elif dx < edge + ring and edge >= 0:
                    px[x, y] = MORTAR if (y + dx) % 5 == 0 else ring_c

    def tree(x, y, length, angle, depth, width):
        if depth == 0 or length < 2:
            return
        x1 = x + length * math.cos(angle)
        y1 = y - length * math.sin(angle)
        steps = int(length * 2) + 1
        for i in range(steps):
            t = i / steps
            px_, py_ = x + (x1 - x) * t, y + (y1 - y) * t
            for w in range(-(width // 2), width - width // 2):
                xx, yy = int(px_ + w), int(py_)
                if 0 <= xx < W and 0 <= yy < H:
                    px[xx, yy] = TREE
        for turn in (-0.5, 0.45) if depth > 1 else (-0.4,):
            tree(x1, y1, length * rng.uniform(0.6, 0.78), angle + turn + rng.uniform(-0.2, 0.2), depth - 1, max(1, width - 1))

    # Sky: a gradient, stars and a moon above the middle of the picture.
    for y in range(HORIZON):
        c = mix(SKY_TOP, SKY_LOW, (y / HORIZON) ** 1.6)
        for x in range(W):
            px[x, y] = c
    for _ in range(90):
        x, y = rng.randrange(VIEW_W), rng.randrange(HORIZON - 30)
        px[x, y] = hexc("c9d0e6") if rng.random() < 0.3 else hexc("6d7396")
    for _ in range(30):
        x, y = more.randrange(VIEW_W, W), more.randrange(HORIZON - 30)
        px[x, y] = hexc("c9d0e6") if more.random() < 0.3 else hexc("6d7396")
    mx, my, mr = 228, 36, 14
    for y in range(my - 30, my + 31):
        for x in range(mx - 30, mx + 31):
            d = math.hypot(x - mx, y - my)
            if d <= mr:
                lit = math.hypot(x - mx + 6, y - my + 4) <= mr + 2
                px[x, y] = hexc("dfe3f2") if lit else hexc("a9b0c9")
            elif d < mr + 15:
                px[x, y] = mix(px[x, y], hexc("8f97c0"), 0.14 * (1 - (d - mr) / 15))
    for cx, cy, cr in ((223, 32, 3), (232, 43, 2), (219, 42, 2)):
        for y in range(cy - cr, cy + cr + 1):
            for x in range(cx - cr, cx + cr + 1):
                if math.hypot(x - cx, y - cy) <= cr:
                    px[x, y] = shade(px[x, y], 0.86)

    sky_only = img.copy()

    # Far hills.
    for x in range(W):
        h = 16 + 8 * math.sin(x / 41) + 4 * math.sin(x / 13 + 1.3)
        for y in range(int(HORIZON - h), HORIZON):
            px[x, y] = hexc("15141f")

    # Ground: dark earth with a little grass.
    for y in range(HORIZON, H):
        t = (y - HORIZON) / (H - HORIZON)
        base = mix(hexc("100f17"), hexc("1c1b27"), t)
        for x in range(W):
            r = rng.random() if x < VIEW_W else more.random()
            px[x, y] = shade(base, 1.3) if r < 0.05 else (hexc("1c2620") if r < 0.07 else base)

    # The rocky rise the hall stands on, sloping down to the left.
    for x in range(250, W):
        top = BASE + max(0, (300 - x)) * 0.9 + max(0, x - 590) * 0.9 + 3 * math.sin(x / 5)
        bottom = 178 + 6 * math.sin(x / 17)
        for y in range(int(top), int(bottom)):
            c = ROCK[hash((x // 9, y // 7, (x + y) // 13)) % len(ROCK)]
            if (x + 2 * y) % 23 == 0:
                c = hexc("1a1924")
            px[x, y] = c
        if int(top) < H:
            px[x, int(top)] = ROCK_HI
    boulders = [(rng.randrange(255, VIEW_W), rng.randrange(140, 180), rng.randrange(3, 8)) for _ in range(26)]
    boulders += [(more.randrange(VIEW_W, 630), more.randrange(140, 180), more.randrange(3, 8)) for _ in range(9)]
    for bx, by, br in boulders:  # boulders on the slope
        for y in range(by - br, by + 1):
            for x in range(bx - br, bx + br + 1):
                if (x - bx) ** 2 + ((y - by) * 1.4) ** 2 <= br * br and 0 <= x < W:
                    px[x, y] = ROCK_HI if y - (by - br) < 2 and x < bx else ROCK[(x + y) % 4]

    # ---- The hall: a gothic dungeon on the rise ----
    # A lower wing on the right, ending in a dark edge.
    bricks(456, 78, 566, BASE, 9, 0.85)
    for x in range(456, 566, 7):
        fill(x, 72, x + 4, 78, BRICK_HI)
    outline = lambda x, y0, y1: [px.__setitem__((x, y), WALL_TOP) for y in range(y0, y1)]
    outline(566, 72, BASE)
    # Middle block with a steep roof.
    bricks(336, 58, 424, BASE, 1)
    for y in range(26, 59):
        half = (y - 26) * 1.45
        for x in range(int(DOOR_X - half), int(DOOR_X + half) + 1):
            if 336 <= x < 424:
                edge = abs(abs(x - DOOR_X) - half) < 1.5
                px[x, y] = BRICK_HI2 if edge else (WALL_TOP if (x + y) % 6 else hexc("24233a"))
    # Towers with spires, darker on their shadowed left side.
    for tx, glow in ((300, WARM), (424, WARM)):
        bricks(tx, 44, tx + 34, BASE, tx)
        for y in range(44, BASE):
            for x in range(tx, tx + 6):
                px[x, y] = shade(px[x, y], 0.72)
        for y in range(8, 45):
            half = (y - 8) * 0.5
            for x in range(int(tx + 17 - half), int(tx + 17 + half) + 1):
                px[x, y] = BRICK_HI2 if abs(x - (tx + 17 - half)) < 1 else WALL_TOP
        fill(tx + 16, 4, tx + 18, 9, BRICK_HI2)
        arch(tx + 17, 4, 84, 66, lambda x, y, g=glow: g if (x + y) % 9 else shade(g, 0.7), ring=2)
        arch(tx + 17, 3, 112, 100, DARK, ring=1)
    # Buttresses between the towers and the middle block.
    for bx in (334, 422):
        fill(bx, 52, bx + 3, BASE, hexc("2a293a"))
        fill(bx, 52, bx + 1, BASE, BRICK_HI)
    # Tall arched windows, warm light inside, a stone bar down the middle.
    for wx in (350, 410):
        arch(wx, 6, 120, 92, lambda x, y, wx=wx: MORTAR if x == wx or y % 9 == 0 else (WARM if (x + y) % 7 else WARM_L), ring=2)
    # The eye: a round window glowing like the teleport tiles.
    ex, ey = DOOR_X, 66
    for y in range(ey - 13, ey + 14):
        for x in range(ex - 13, ex + 14):
            d = math.hypot(x - ex, y - ey)
            if d <= 9:
                eye = ((x - ex) / 9) ** 2 + ((y - ey) / 5) ** 2 <= 1
                c = hexc("0e2a33")
                if eye:
                    c = hexc("d8f3f6")
                    if math.hypot(x - ex, y - ey) <= 4:
                        c = CYAN
                    if math.hypot(x - ex, y - ey) <= 2:
                        c = DARK
                px[x, y] = c
            elif d <= 12:
                ang = math.atan2(y - ey, x - ex)
                px[x, y] = MORTAR if abs(math.sin(ang * 6)) < 0.18 else BRICK_HI
    px[ex + 1, ey - 2] = CYAN_L
    # The door: a pointed arch, dark inside, one wooden leaf flung open.
    arch(DOOR_X, 11, BASE, 100, lambda x, y: mix(hexc("030207"), hexc("1a1410"), (y - 88) / 40), ring=3, ring_c=BRICK_HI2)
    for x in range(DOOR_X + 11, DOOR_X + 22):
        t = (x - DOOR_X - 11) / 11
        y0, y1 = int(94 - 4 * t), int(BASE + 4 * t)
        for y in range(y0, y1):
            c = WOOD[((x - DOOR_X) // 3) % len(WOOD)]
            if (x - DOOR_X) % 3 == 0 or y in (y0 + 6, y1 - 8):
                c = WOOD_D
            px[x, y] = c

    # Stairs from the door down to the path.
    for y in range(BASE, STAIRS_BOTTOM):
        t = (y - BASE) / (STAIRS_BOTTOM - BASE)
        cx = DOOR_X + (STAIRS_X - DOOR_X) * t
        half = 13 + 11 * t
        step = (y - BASE) % 5
        for x in range(int(cx - half), int(cx + half) + 1):
            edge = abs(x - (cx - half)) < 1.5 or abs(x - (cx + half)) < 1.5
            c = BRICK_HI2 if step == 0 else (shade(FLOOR[1], 0.62) if step < 3 else shade(FLOOR[2], 0.45))
            px[x, y] = MORTAR if edge else c

    # The winding path towards the camera.
    rows = [STAIRS_BOTTOM + int((H - STAIRS_BOTTOM) * (n / 10) ** 1.6) for n in range(11)]
    for y in range(STAIRS_BOTTOM, H):
        t = (y - STAIRS_BOTTOM) / (H - STAIRS_BOTTOM)
        cx, half = path_centre(y), path_half(y)
        n = max(i for i in range(10) if rows[i] <= y)
        for x in range(int(cx - half), int(cx + half) + 1):
            if not 0 <= x < W:
                continue
            u = (x - cx) / half
            col = (u + 1) * (2 + n * 0.5) + (n % 2) * 0.5
            frac = col - math.floor(col)
            edge = abs(x - (cx - half)) < 1.5 or abs(x - (cx + half)) < 1.5
            if y == rows[n] or frac < 0.05 + 0.04 * (1 - t) or edge:
                c = FLOOR_LINE
            else:
                c = shade(FLOOR[hash((n, int(col))) % len(FLOOR)], 0.5 + 0.38 * t)
            px[x, y] = c

    # Lantern pillars at the foot of the stairs.
    for lx in (350, 396):
        fill(lx - 3, 150, lx + 4, 170, BRICKS[0])
        fill(lx - 3, 150, lx - 2, 170, BRICK_HI)
        fill(lx - 4, 146, lx + 5, 150, BRICK_HI2)
        fill(lx - 2, 140, lx + 3, 146, DARK)
        fill(lx - 1, 141, lx + 2, 145, WARM)
        px[lx, 142] = WARM_L
        fill(lx - 3, 138, lx + 4, 140, MORTAR)

    # Dead trees.
    tree(276, 150, 16, math.pi / 2 + 0.15, 5, 3)
    tree(468, 176, 18, math.pi / 2 - 0.2, 5, 3)
    tree(46, 160, 18, math.pi / 2 + 0.1, 6, 3)
    tree(160, 158, 10, math.pi / 2 - 0.2, 4, 2)
    tree(612, 168, 17, math.pi / 2 + 0.12, 5, 3)

    # Warm light from the windows, door and lanterns.
    glow = Image.new("RGBA", (W, H), CLEAR)
    gp = glow.load()
    for gx, gy, rad, strength in ((350, 143, 40, 80), (396, 143, 40, 80), (DOOR_X, 116, 34, 55),
                                  (350, 106, 22, 40), (410, 106, 22, 40)):
        for y in range(max(0, gy - rad), min(H, gy + rad)):
            for x in range(max(0, gx - rad), min(W, gx + rad)):
                d = math.hypot(x - gx, (y - gy) * 1.1)
                if d < rad:
                    a0 = gp[x, y][3]
                    gp[x, y] = (255, 150, 60, min(255, a0 + int(strength * (1 - d / rad) ** 2)))
    img = Image.alpha_composite(img, glow)

    img.convert("RGB").save(BG_OUT)
    return img, sky_only


# ---------------------------------------------------------------- doorway: fire and steel door

# The doorway's opening in the background, in pixels: x 370-390, rows 86-127 (see arch() above).
OPEN_X0, OPEN_Y0, OPEN_W, OPEN_H = 370, 86, 21, 42
OPEN_SIDE_TOP, OPEN_HALF = 100, 11


def in_opening(x, y):
    """Whether pixel (x, y) of the opening box (0,0 = its top-left) is inside the pointed arch."""
    gy = y + OPEN_Y0
    dx = abs(x + OPEN_X0 - DOOR_X)
    if gy >= OPEN_SIDE_TOP:
        return dx < OPEN_HALF
    k = (OPEN_SIDE_TOP - gy) / (OPEN_HALF * 1.3)
    return k <= 1 and dx < OPEN_HALF * (1 - k ** 1.6)


def opening_polygon():
    """The arch as a CSS clip-path polygon, in % of the opening box."""
    pts = []
    for y in range(OPEN_H + 1):
        xs = [x for x in range(OPEN_W) if in_opening(x, min(y, OPEN_H - 1))]
        if xs:
            pts.append((xs[0], y))
    left = [(x, y) for x, y in pts]
    right = [(OPEN_W - x, y) for x, y in reversed(pts)]
    return "polygon(" + ", ".join(f"{100 * x / OPEN_W:.1f}% {100 * y / OPEN_H:.1f}%" for x, y in left + right) + ")"


def build_door():
    """A riveted steel door shaped like the arch: plates, bands of rivets, light from the moon on the right."""
    img = Image.new("RGBA", (OPEN_W, OPEN_H), CLEAR)
    steel = [hexc("4a5266"), hexc("535c71"), hexc("4e566a")]
    for y in range(OPEN_H):
        for x in range(OPEN_W):
            if not in_opening(x, y):
                continue
            c = steel[(x // 7) % len(steel)]
            if x % 7 == 0:
                c = hexc("2b3040")
            elif x % 7 == 6:
                c = hexc("6b768e")
            if y in (12, 13, 26, 27, 38, 39):
                c = hexc("3a4052") if y % 2 else hexc("7d89a2")
            if y in (12, 26, 38) and x % 4 == 2:
                c = hexc("b4bfd4")
            if not in_opening(x - 1, y) or not in_opening(x, y - 1):
                c = hexc("23273a")
            elif not in_opening(x + 1, y):
                c = hexc("8792ab")
            if y == OPEN_H - 1:
                c = hexc("1a1d2a")
            img.putpixel((x, y), c)
    # A heavy ring handle.
    for x, y in ((14, 20), (15, 19), (16, 20), (14, 21), (16, 21), (15, 22)):
        img.putpixel((x, y), hexc("c2ccde") if y < 21 else hexc("8792ab"))
    img.save(DOOR_OUT)


def build_fire():
    """
    Four frames of fire roaring in the doorway. Heat starts at full on the floor and each pixel takes
    the heat of one below it (drifting sideways a little), cooling as it rises, so the flames lick upwards.
    """
    rng = random.Random(7)
    ramp = [hexc("2a0a06"), hexc("4a0f08"), hexc("7a1a0c"), hexc("a8280d"), hexc("d2440f"), hexc("f06a12"),
            hexc("ff8e23"), hexc("ffad3b"), hexc("ffcb42"), hexc("ffde7b"), hexc("fff6d0")]
    top = len(ramp) * 3 - 1
    heat = [[0] * OPEN_W for _ in range(OPEN_H)]
    heat[OPEN_H - 1] = [top] * OPEN_W

    def step():
        for y in range(OPEN_H - 1):
            for x in range(OPEN_W):
                src = heat[y + 1][x]
                cool = rng.choice((0, 0, 1, 1, 2, 3))
                nx = min(OPEN_W - 1, max(0, x + rng.choice((-1, 0, 1, 1))))
                heat[y][nx] = max(0, src - cool)

    for _ in range(80):
        step()
    sheet = Image.new("RGBA", (OPEN_W * 4, OPEN_H), CLEAR)
    for f in range(4):
        for _ in range(3):
            step()
        for y in range(OPEN_H):
            for x in range(OPEN_W):
                if in_opening(x, y):
                    sheet.putpixel((f * OPEN_W + x, y), ramp[min(len(ramp) - 1, heat[y][x] // 3)])
    sheet.save(FIRE_OUT)


# ---------------------------------------------------------------- storm: clouds and lightning


def sky_mask(bg, sky_only):
    """True where the finished background still shows sky, so the storm can stay behind the hall."""
    a, b = bg.load(), sky_only.load()
    return [[a[x, y][:3] == b[x, y][:3] for x in range(W)] for y in range(H)]


def build_clouds(mask):
    """Heavy storm clouds: a solid bank at the top with a lumpy underside, lit a little from below."""
    rng = random.Random(23)
    puffs = []
    x = -20
    while x < W + 20:
        r = rng.uniform(12, 26)
        puffs.append((x, rng.uniform(28, 58), r))
        puffs.append((x + r * 0.6, rng.uniform(8, 30), r * 1.2))
        x += r * 0.9
    img = Image.new("RGBA", (W, H), CLEAR)
    px = img.load()
    for y in range(H):
        for x in range(W):
            if not mask[y][x]:
                continue
            depth = -1.0  # how far inside the cloud bank, in pixels; negative = outside
            for cx, cy, r in puffs:
                if abs(x - cx) < r and abs(y - cy) < r:
                    depth = max(depth, r - math.hypot(x - cx, y - cy))
            if y < 14:
                depth = max(depth, 14 - y + 4)
            if depth < 0:
                continue
            if depth < 1.5:
                c = hexc("55536f")  # lit rim along the edge
            elif depth < 4:
                c = hexc("3d3c55")
            elif depth < 9:
                c = hexc("302f46")
            else:
                c = hexc("27263b") if hash((x // 5, y // 4)) % 5 else hexc("2c2b41")
            px[x, y] = c
    img.save(CLOUDS_OUT)


def bolt_path(rng, x, y, end_y, end_x=None):
    """A jagged bolt from (x, y) down to row end_y, as a list of points, with forks as extra lists."""
    main, forks = [(x, y)], []
    while y < end_y:
        y += rng.randint(4, 9)
        if end_x is not None:
            x += (end_x - x) * 0.25 + rng.randint(-5, 5)
        else:
            x += rng.randint(-7, 7)
        main.append((x, min(y, end_y)))
        if rng.random() < 0.3 and y < end_y - 10:
            fx, fy, fork = x, y, [(x, y)]
            for _ in range(rng.randint(2, 4)):
                fx += rng.choice((-1, 1)) * rng.randint(4, 9)
                fy += rng.randint(3, 8)
                fork.append((fx, fy))
            forks.append(fork)
    if end_x is not None:
        main[-1] = (end_x, end_y)
    return [main] + forks


def build_bolts(mask):
    """Three bolts: one far off on the left, one in the middle sky, one striking the hall's roof peak."""
    rng = random.Random(41)
    bolts = [bolt_path(rng, 118, 34, 148), bolt_path(rng, 268, 40, 150), bolt_path(rng, 400, 0, 26, end_x=DOOR_X)]
    sheet = Image.new("RGBA", (W, H * 3), CLEAR)
    for i, lines in enumerate(bolts):
        layer = Image.new("RGBA", (W, H), CLEAR)
        lp = layer.load()

        def dot(x, y, c):
            x, y = int(round(x)), int(round(y))
            # The roof bolt may touch the roof itself; the others stay behind the hall and hills.
            if 0 <= x < W and 0 <= y < H and (mask[y][x] or (i == 2 and y <= 27)):
                old = lp[x, y]
                if c[3] >= old[3]:
                    lp[x, y] = c

        for n, pts in enumerate(lines):
            core = hexc("f4f8ff") if n == 0 else hexc("c9d6ff")
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                steps = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
                for k in range(steps + 1):
                    x, y = x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps
                    for dx in (-2, -1, 0, 1, 2):
                        dot(x + dx, y, (150, 170, 255, 50) if abs(dx) == 2 else (170, 190, 255, 150))
                    dot(x, y, core)
        sheet.paste(layer, (0, i * H))
    sheet.save(BOLTS_OUT)


# ---------------------------------------------------------------- stat icons

ICON_COLOURS = {
    "o": hexc("1a1420"), "b": hexc("d9cdb0"), "h": hexc("f4eedc"), "s": hexc("a3957a"), "d": hexc("2a1e2e"),
}

FOOT = [
    ".hb.b.",
    ".bb.bs",
    "......",
    ".hbbb.",
    "hbbbbs",
    "hbbbbs",
    ".bbbs.",
    ".bbs..",
    ".bbbs.",
    ".bbbbs",
    ".sbbs.",
]

SKULL = [
    "....oooooooo....",
    "...ohhbbbbbbo...",
    "..ohhbbbbbbbbo..",
    ".ohbbbbbbbbbbbo.",
    ".ohbbbbbbbbbbso.",
    ".obddddbbddddso.",
    ".obddddbbddddso.",
    ".obbddbbbbddbso.",
    "..obbbbddbbbso..",
    "...obbbddbbso...",
    "....obbbbbso....",
    "....obobobo.....",
    "....obobobo.....",
    ".....ooooo......",
]


def draw_grid(img, grid, x0, y0, mirror=False):
    for y, line in enumerate(grid):
        for x, ch in enumerate(reversed(line) if mirror else line):
            if ch in ICON_COLOURS:
                img.putpixel((x0 + x, y0 + y), ICON_COLOURS[ch])


def build_icons():
    """Two footprints for Turns and a skull for Times died, in the hero's pixel size."""
    feet = Image.new("RGBA", (16, 16), CLEAR)
    draw_grid(feet, FOOT, 1, 5, mirror=True)
    draw_grid(feet, FOOT, 9, 1)
    feet.save(FEET_OUT)
    skull = Image.new("RGBA", (16, 16), CLEAR)
    draw_grid(skull, SKULL, 0, 1)
    skull.save(SKULL_OUT)


BLOOD_D, BLOOD, BLOOD_L, BLOOD_HI = hexc("4e0808"), hexc("8a1010"), hexc("b82020"), hexc("e0584a")


def build_bloody_gem():
    """
    The gem with blood on it: a splash over the top left of the crown, streaks running down the
    facets, and a drip hanging from the point (the loss screen lets a drop fall from there).
    """
    gem = Image.open(GEM_IN).convert("RGBA")
    out = gem.copy()
    w, h = gem.size
    solid = lambda x, y: 0 <= x < w and 0 <= y < h and gem.getpixel((x, y))[3] > 0
    top = {x: next((y for y in range(h) if solid(x, y)), None) for x in range(w)}
    # The splash: an uneven blot on the crown.
    for y in range(h):
        for x in range(w):
            if solid(x, y) and ((x - 10) / 6.5) ** 2 + ((y - 8) / 3.2) ** 2 <= 1 + 0.25 * math.sin(x * 2.1 + y):
                out.putpixel((x, y), BLOOD_HI if (x, y) in ((8, 7), (9, 7), (12, 8)) else BLOOD if x > 6 else BLOOD_D)
    # Streaks running down from the crown: (x, length).
    for x, length in ((7, 7), (11, 12), (12, 9), (16, 5), (21, 8), (22, 4)):
        if top[x] is None:
            continue
        for y in range(top[x], top[x] + length):
            if solid(x, y):
                out.putpixel((x, y), BLOOD_L if y == top[x] + length - 1 else BLOOD)
                if solid(x - 1, y) and y < top[x] + length - 2:
                    out.putpixel((x - 1, y), BLOOD_D)
    # The point at the bottom: blood gathers there and hangs in a drip.
    tip_y = max(y for x in range(w) for y in range(h) if solid(x, y))
    tip_x = round(sum(x for x in range(w) if solid(x, tip_y)) / max(1, sum(1 for x in range(w) if solid(x, tip_y))))
    for y in range(tip_y - 3, tip_y + 1):
        for x in range(tip_x - 1, tip_x + 1):
            if solid(x, y):
                out.putpixel((x, y), BLOOD)
    for y in range(tip_y + 1, min(h, tip_y + 3)):
        out.putpixel((tip_x, y), BLOOD)
    if tip_y + 4 < h:
        for x, y in ((tip_x - 1, tip_y + 3), (tip_x, tip_y + 3), (tip_x - 1, tip_y + 4), (tip_x, tip_y + 4)):
            out.putpixel((x, y), BLOOD_D if y == tip_y + 4 else BLOOD_L)
    out.save(GEM_BLOODY_OUT)
    return tip_x, tip_y


def build_blood_moon():
    """
    The background's moon (centre 228,36, radius 14) redrawn in deep crimson, same light and craters,
    one pixel larger all round so none of the white moon's rim shows past it.
    """
    mx, my, mr = 15, 15, 15
    img = Image.new("RGBA", (31, 31), CLEAR)
    for y in range(31):
        for x in range(31):
            if math.hypot(x - mx, y - my) <= mr:
                lit = math.hypot(x - mx + 6, y - my + 4) <= mr + 1
                img.putpixel((x, y), hexc("9e2b22") if lit else hexc("5c1714"))
    for cx, cy, cr in ((10, 11, 3), (19, 22, 2), (6, 21, 2)):
        for y in range(cy - cr, cy + cr + 1):
            for x in range(cx - cr, cx + cr + 1):
                if math.hypot(x - cx, y - cy) <= cr and img.getpixel((x, y))[3]:
                    img.putpixel((x, y), shade(img.getpixel((x, y)), 0.8))
    img.save(RED_MOON_OUT)


def eye_frame(look, mad=0):
    """
    The hall's round eye window (centre 380,66 in the background), 19x19, with the pupil moved by
    look = (dx, dy). mad > 0 narrows it into a glare: an upper lid slanting down to the right like a
    frowning brow, a raised lower lid, and a red iris with a slit pupil; mad 2 squints harder.
    """
    img = Image.new("RGBA", (19, 19), CLEAR)
    ex, ey = 9, 9
    lid, lid_edge = hexc("2c2b41"), hexc("13121c")
    for y in range(19):
        for x in range(19):
            if math.hypot(x - ex, y - ey) > 9:
                continue
            c = hexc("0e2a33")
            if ((x - ex) / 9) ** 2 + ((y - ey) / 5) ** 2 <= 1:
                c = hexc("d8f3f6")
                ix, iy = ex + look[0], ey + look[1]
                if math.hypot(x - ix, y - iy) <= 4:
                    c = hexc("c62a1e") if mad else CYAN
                    if mad and math.hypot(x - ix, y - iy) <= 2:
                        c = hexc("ff6a3a")
                if mad:
                    if abs(x - ix) <= 0 and abs(y - iy) <= 2:
                        c = DARK
                elif math.hypot(x - ix, y - iy) <= 2:
                    c = DARK
                if mad:
                    top = ey - 3 + mad + 0.3 * (x - ex)
                    bottom = ey + 4 - mad
                    if y < top:
                        c = lid_edge if y >= top - 1 else lid
                    elif y > bottom:
                        c = lid_edge if y <= bottom + 1 else lid
            img.putpixel((x, y), c)
    if not mad:
        img.putpixel((ex + look[0] + 1, ey + look[1] - 2), CYAN_L)
    return img


def build_eye():
    """Frames: 0 down, 1 down-right, 2 down-left, 3 further left, 4 mad, 5 squinting harder, 6 straight."""
    frames = [eye_frame((0, 2)), eye_frame((1, 2)), eye_frame((-1, 2)), eye_frame((-3, 1)),
              eye_frame((-2, 1), 1), eye_frame((-2, 1), 2), eye_frame((0, 0))]
    sheet = Image.new("RGBA", (19 * len(frames), 19), CLEAR)
    for i, f in enumerate(frames):
        sheet.paste(f, (i * 19, 0))
    sheet.save(EYE_OUT)


if __name__ == "__main__":
    build_hero()
    build_hero_lost()
    Image.open(HERO_IN).convert("RGBA").crop((22, 0, 32, 13)).save(TORCH_OUT)  # the torch he drops
    bg, sky_only = build_background()
    build_door()
    build_fire()
    mask = sky_mask(bg, sky_only)
    build_clouds(mask)
    build_bolts(mask)
    build_icons()
    print("bloody gem drip at", build_bloody_gem())
    build_blood_moon()
    build_eye()
    print("wrote", HERO_OUT.relative_to(CLIENT), "and", BG_OUT.relative_to(CLIENT))
    print("@keyframes run-out (paste into end-screen.component.css):")
    print(run_keyframes())
    print(float_keyframes())
    print("doorway clip-path:", opening_polygon())
