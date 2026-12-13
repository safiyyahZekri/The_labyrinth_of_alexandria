import {
  facingToward,
  GHOST_SHEET,
  HERO_SHEET,
  MAX_WALK_MS,
  nextMotion,
  SpriteSheet,
  spriteVars,
  START_MOTION,
  walkFrames,
  walkStep,
} from './sprites';

describe('sprites', () => {
  describe('nextMotion', () => {
    it('turns towards each neighbouring cell stepped onto and counts the step', () => {
      const from = { x: 3, y: 3 };
      expect(nextMotion(START_MOTION, from, { x: 4, y: 3 })).toEqual({ facing: 'RIGHT', steps: 1 });
      expect(nextMotion(START_MOTION, from, { x: 2, y: 3 })).toEqual({ facing: 'LEFT', steps: 1 });
      expect(nextMotion(START_MOTION, from, { x: 3, y: 2 })).toEqual({ facing: 'UP', steps: 1 });
      expect(nextMotion(START_MOTION, from, { x: 3, y: 4 })).toEqual({ facing: 'DOWN', steps: 1 });
    });

    it('keeps counting steps', () => {
      const once = nextMotion(START_MOTION, { x: 0, y: 0 }, { x: 1, y: 0 });
      expect(nextMotion(once, { x: 1, y: 0 }, { x: 1, y: 1 })).toEqual({ facing: 'DOWN', steps: 2 });
    });

    it('changes nothing for a figure that stood still', () => {
      const motion = { facing: 'LEFT' as const, steps: 4 };
      expect(nextMotion(motion, { x: 2, y: 2 }, { x: 2, y: 2 })).toBe(motion);
    });

    it('does not count a jump, such as a loophole or being sent back, as a step', () => {
      const motion = { facing: 'UP' as const, steps: 4 };
      expect(nextMotion(motion, { x: 2, y: 2 }, { x: 9, y: 7 })).toBe(motion);
      expect(nextMotion(motion, { x: 2, y: 2 }, { x: 3, y: 3 })).toBe(motion);
    });
  });

  describe('facingToward', () => {
    const at = { x: 5, y: 5 };

    it('faces along the axis on which the target is further away', () => {
      expect(facingToward(at, { x: 9, y: 6 }, 'UP')).toBe('RIGHT');
      expect(facingToward(at, { x: 1, y: 3 }, 'UP')).toBe('LEFT');
      expect(facingToward(at, { x: 6, y: 9 }, 'UP')).toBe('DOWN');
      expect(facingToward(at, { x: 4, y: 0 }, 'DOWN')).toBe('UP');
    });

    it('faces sideways when the target is as far one way as the other', () => {
      expect(facingToward(at, { x: 7, y: 7 }, 'UP')).toBe('RIGHT');
      expect(facingToward(at, { x: 3, y: 3 }, 'DOWN')).toBe('LEFT');
    });

    it('keeps the fallback when standing on the target', () => {
      expect(facingToward(at, { x: 5, y: 5 }, 'UP')).toBe('UP');
    });
  });

  describe('walkFrames', () => {
    it('plays a short walk whole', () => {
      expect(walkFrames({ row: 6, frames: 3, frameMs: 150 })).toBe(3);
    });

    it('cuts a long walk to the frames that fit in MAX_WALK_MS, at its own speed', () => {
      const long = { row: 4, frames: 12, frameMs: 120 };
      expect(walkFrames(long)).toBe(Math.floor(MAX_WALK_MS / 120));
      expect(walkFrames(long) * long.frameMs).toBeLessThanOrEqual(MAX_WALK_MS);
    });

    it('always plays at least one frame', () => {
      expect(walkFrames({ row: 0, frames: 4, frameMs: MAX_WALK_MS * 2 })).toBe(1);
    });

    it('gives the ghost a walk no longer than MAX_WALK_MS, so it idles between steps', () => {
      for (const pose of Object.values(GHOST_SHEET.poses)) {
        expect(walkFrames(pose.walk) * pose.walk.frameMs).toBeLessThanOrEqual(MAX_WALK_MS);
      }
    });
  });

  describe('walkStep', () => {
    it('plays no walk before the first step, then alternates between the two walks', () => {
      expect(walkStep(START_MOTION)).toBeNull();
      expect(walkStep({ facing: 'DOWN', steps: 1 })).toBe(1);
      expect(walkStep({ facing: 'DOWN', steps: 2 })).toBe(0);
      expect(walkStep({ facing: 'DOWN', steps: 3 })).toBe(1);
    });
  });

  describe('spriteVars', () => {
    it('gives the rows and timings of the pose the figure faces', () => {
      expect(spriteVars(GHOST_SHEET, { facing: 'RIGHT', steps: 0 })).toEqual({
        '--sheet-cols': 16,
        '--sheet-rows': 8,
        '--idle-row': 2,
        '--idle-frames': 16,
        '--idle-ms': '130ms',
        '--walk-row': 6,
        '--walk-frames': 3,
        '--walk-ms': '150ms',
        '--flip': 1,
      });
    });

    it('mirrors the hero facing left, which has no rows of its own', () => {
      const left = spriteVars(HERO_SHEET, { facing: 'LEFT', steps: 0 });
      const right = spriteVars(HERO_SHEET, { facing: 'RIGHT', steps: 0 });
      expect(left).toEqual({ ...right, '--flip': -1 });
    });
  });

  describe('sheets', () => {
    function checkFits(sheet: SpriteSheet): void {
      for (const pose of Object.values(sheet.poses)) {
        for (const animation of [pose.idle, pose.walk]) {
          expect(animation.row).toBeLessThan(sheet.rows);
          expect(animation.frames).toBeGreaterThan(0);
          expect(animation.frames).toBeLessThanOrEqual(sheet.cols);
        }
      }
    }

    it('keeps every animation inside its sheet', () => {
      checkFits(HERO_SHEET);
      checkFits(GHOST_SHEET);
    });
  });
});
