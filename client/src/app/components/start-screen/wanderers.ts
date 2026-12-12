import { START_MAZE_MAP } from './start-maze-map';

/** How many enemies wander the start screen's maze. */
export const WANDERER_COUNT = 7;

type Dir = 'up' | 'down' | 'left' | 'right';

const STEPS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

interface Wanderer {
  readonly el: HTMLElement;
  x: number;
  y: number;
  dir: Dir;
  /** How far along the step from (x, y) towards dir, from 0 to 1. */
  progress: number;
  /** Cells per second. */
  speed: number;
}

/**
 * The game's hooded enemies (public/sprites/maze-enemy.png, as on the game board), walking the
 * corridors of the start screen's background maze, whose exit glows as it does in the game. They live in a stage the size of the background picture,
 * scaled the way `background-size: cover` scales the picture, so they stay on its corridors at any
 * window size. Everything is plain DOM moved from requestAnimationFrame, outside Angular's change
 * detection.
 */
export class Wanderers {
  private readonly rows = START_MAZE_MAP.rows;
  private readonly wanderers: Wanderer[] = [];
  private frame = 0;
  private last = 0;

  constructor(
    private readonly backdrop: HTMLElement,
    private readonly stage: HTMLElement,
  ) {}

  start(count = WANDERER_COUNT, random: () => number = Math.random): void {
    this.stop();
    const { cell, width, height } = START_MAZE_MAP;
    this.stage.style.width = `${width}px`;
    this.stage.style.height = `${height}px`;

    const floors: [number, number][] = [];
    this.rows.forEach((row, y) =>
      [...row].forEach((c, x) => {
        // Keep them off the outermost cells, which the picture only shows in part.
        if (c === '.' && x > 0 && y > 0 && x < row.length - 1 && y < this.rows.length - 1) {
          floors.push([x, y]);
        }
      }),
    );

    for (let i = 0; i < count && floors.length > 0; i++) {
      const [x, y] = floors.splice(Math.floor(random() * floors.length), 1)[0];
      const el = document.createElement('div');
      el.className = 'wanderer';
      el.style.width = el.style.height = `${cell}px`;
      this.stage.appendChild(el);
      const w: Wanderer = { el, x, y, dir: 'down', progress: 0, speed: 1.3 + random() * 1.2 };
      w.dir = this.choose(w, random) ?? 'down';
      this.wanderers.push(w);
      this.place(w);
    }

    this.lightExit();
    this.fit();
    window.addEventListener('resize', this.fit);

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!still && typeof requestAnimationFrame === 'function') {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  stop(): void {
    if (this.frame !== 0) {
      cancelAnimationFrame(this.frame);
    }
    this.frame = 0;
    this.last = 0;
    window.removeEventListener('resize', this.fit);
    this.wanderers.splice(0).forEach((w) => w.el.remove());
    this.stage.querySelector('.exit-glow')?.remove();
  }

  /** The exit arch's light, over the picture, as the game board shows an exit through the dark. */
  private lightExit(): void {
    const { cell, offsetX, offsetY, exit } = START_MAZE_MAP;
    const glow = document.createElement('div');
    glow.className = 'exit-glow';
    glow.style.width = glow.style.height = `${cell}px`;
    glow.style.transform = `translate(${(exit.x + offsetX) * cell}px, ${(exit.y + offsetY) * cell}px)`;
    this.stage.prepend(glow);
  }

  /** Scales and centres the stage over the backdrop, as `background-size: cover` does the picture. */
  private readonly fit = (): void => {
    const { width, height } = START_MAZE_MAP;
    const w = this.backdrop.clientWidth;
    const h = this.backdrop.clientHeight;
    const scale = Math.max(w / width, h / height) || 1;
    const dx = (w - width * scale) / 2;
    const dy = (h - height * scale) / 2;
    this.stage.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
  };

  private readonly tick = (now: number): void => {
    const dt = this.last === 0 ? 0 : Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    for (const w of this.wanderers) {
      w.progress += w.speed * dt;
      while (w.progress >= 1) {
        const [sx, sy] = STEPS[w.dir];
        w.x += sx;
        w.y += sy;
        w.progress -= 1;
        w.dir = this.choose(w) ?? OPPOSITE[w.dir];
      }
      this.place(w);
    }
    this.frame = requestAnimationFrame(this.tick);
  };

  /**
   * The next direction at a junction: any open way but back, picked at random, with a lean towards
   * going straight on so they roam down corridors rather than jitter; back only at a dead end.
   */
  private choose(w: Wanderer, random: () => number = Math.random): Dir | null {
    const open = (Object.keys(STEPS) as Dir[]).filter((d) => this.isFloor(w.x + STEPS[d][0], w.y + STEPS[d][1]));
    const ahead = open.filter((d) => d !== OPPOSITE[w.dir]);
    if (ahead.length === 0) {
      return open[0] ?? null;
    }
    if (ahead.includes(w.dir) && random() < 0.55) {
      return w.dir;
    }
    return ahead[Math.floor(random() * ahead.length)];
  }

  private isFloor(x: number, y: number): boolean {
    return this.rows[y]?.[x] === '.';
  }

  private place(w: Wanderer): void {
    const { cell, offsetX, offsetY } = START_MAZE_MAP;
    const [sx, sy] = STEPS[w.dir];
    const px = (w.x + sx * w.progress + offsetX) * cell;
    const py = (w.y + sy * w.progress + offsetY) * cell;
    w.el.style.transform = `translate(${px}px, ${py}px)`;
    w.el.dataset['dir'] = w.dir;
  }
}
