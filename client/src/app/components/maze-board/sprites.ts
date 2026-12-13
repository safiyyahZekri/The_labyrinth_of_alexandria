import { Direction } from '../../models/direction';
import { Position } from '../../models/position';

/**
 * The animated figures on the board: the hero and the enemies. Each is drawn from a sprite sheet of
 * 32 x 32 frames, one animation per row. A figure faces the way it last stepped, plays its walk
 * once for every step, and otherwise idles. The board's CSS plays the rows; this file says which
 * row, how many frames and how fast, so it must agree with the sheets in public/sprites.
 */

/** One row of a sheet. */
export interface SheetAnimation {
  readonly row: number;
  readonly frames: number;
  /** How long each frame shows, in milliseconds. */
  readonly frameMs: number;
}

/** How a figure looks while facing one way. */
export interface Pose {
  readonly idle: SheetAnimation;
  readonly walk: SheetAnimation;
  /** Draw the rows mirrored, for a sheet that has no rows for this side. */
  readonly flip: boolean;
}

/** A sprite sheet: its size in frames and a pose for each way the figure can face. */
export interface SpriteSheet {
  readonly cols: number;
  readonly rows: number;
  readonly poses: Readonly<Record<Direction, Pose>>;
}

const HERO_RIGHT: Pose = {
  idle: { row: 5, frames: 6, frameMs: 150 },
  walk: { row: 2, frames: 6, frameMs: 10 },
  flip: false,
};

/**
 * public/sprites/hero.png: 6 x 6 frames. Rows 0-2 walk facing front, back and right; rows 3-5 idle
 * the same ways. The sheet has no left rows, so facing left is the right rows mirrored. The sheet
 * came without timings; these are chosen to look right.
 */
export const HERO_SHEET: SpriteSheet = {
  cols: 6,
  rows: 6,
  poses: {
    DOWN: {
      idle: { row: 3, frames: 6, frameMs: 150 },
      walk: { row: 0, frames: 6, frameMs: 50 },
      flip: false,
    },
    UP: {
      idle: { row: 4, frames: 6, frameMs: 150 },
      walk: { row: 1, frames: 6, frameMs: 50 },
      flip: false,
    },
    RIGHT: HERO_RIGHT,
    LEFT: { ...HERO_RIGHT, flip: true },
  },
};

/** public/sprites/enemy-ghost.png: 16 x 8 frames, laid out by tools/sprites/enemy-ghost.json. */
export const GHOST_SHEET: SpriteSheet = {
  cols: 16,
  rows: 8,
  poses: {
    DOWN: {
      idle: { row: 0, frames: 16, frameMs: 130 },
      walk: { row: 4, frames: 12, frameMs: 120 },
      flip: false,
    },
    UP: {
      idle: { row: 1, frames: 16, frameMs: 130 },
      walk: { row: 5, frames: 12, frameMs: 120 },
      flip: false,
    },
    RIGHT: {
      idle: { row: 2, frames: 16, frameMs: 130 },
      walk: { row: 6, frames: 3, frameMs: 150 },
      flip: false,
    },
    LEFT: {
      idle: { row: 3, frames: 16, frameMs: 130 },
      walk: { row: 7, frames: 3, frameMs: 150 },
      flip: false,
    },
  },
};

/** Which way a figure faces, and how many steps it has taken (each one plays the walk once). */
export interface Motion {
  readonly facing: Direction;
  readonly steps: number;
}

/** A figure that has not moved yet faces the player. */
export const START_MOTION: Motion = { facing: 'DOWN', steps: 0 };

/**
 * The motion after a figure went from one cell to another. A step to a neighbouring cell turns it
 * that way and counts as a step. Standing still changes nothing, and neither does a jump (a
 * loophole, or being sent back to the entrance): the figure did not walk there.
 */
export function nextMotion(motion: Motion, from: Position, to: Position): Motion {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) {
    return motion;
  }
  const facing: Direction = dx > 0 ? 'RIGHT' : dx < 0 ? 'LEFT' : dy > 0 ? 'DOWN' : 'UP';
  return { facing, steps: motion.steps + 1 };
}

/**
 * The way a figure at `from` must face to look at `target`: along the axis on which the target is
 * further away, and sideways when it is as far one way as the other. A figure standing on the
 * target keeps `fallback`.
 */
export function facingToward(from: Position, target: Position, fallback: Direction): Direction {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  if (dx === 0 && dy === 0) {
    return fallback;
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'RIGHT' : 'LEFT';
  }
  return dy > 0 ? 'DOWN' : 'UP';
}

/**
 * The CSS custom properties the board's sprite rules read: the sheet's size, and the rows, frame
 * counts and frame times of the pose the figure is in.
 */
export function spriteVars(sheet: SpriteSheet, motion: Motion): Record<string, string | number> {
  const pose = sheet.poses[motion.facing];
  return {
    '--sheet-cols': sheet.cols,
    '--sheet-rows': sheet.rows,
    '--idle-row': pose.idle.row,
    '--idle-frames': pose.idle.frames,
    '--idle-ms': `${pose.idle.frameMs}ms`,
    '--walk-row': pose.walk.row,
    '--walk-frames': walkFrames(pose.walk),
    '--walk-ms': `${pose.walk.frameMs}ms`,
    '--flip': pose.flip ? -1 : 1,
  };
}

/**
 * The longest one step's walk may play, in milliseconds. A step on the board takes a moment, but
 * some walk rows are long (the ghost's front and back walks last 1.44 s); played whole, the figure
 * would still be walking long after it stopped. Longer walks are cut short: they play at their own
 * speed, but only the frames that fit, and then the idle shows until the next step.
 */
export const MAX_WALK_MS = 480;

/** How many frames of a walk one step plays: as many as fit in MAX_WALK_MS, and at least one. */
export function walkFrames(walk: SheetAnimation): number {
  return Math.max(1, Math.min(walk.frames, Math.floor(MAX_WALK_MS / walk.frameMs)));
}

/**
 * Which of the two walk animations to play, or null before the first step. They are the same walk
 * under two names, and alternate with each step, so the walk restarts even when the previous one
 * has not finished.
 */
export function walkStep(motion: Motion): number | null {
  return motion.steps === 0 ? null : motion.steps % 2;
}
