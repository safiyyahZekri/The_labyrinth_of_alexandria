import {
  afterNextRender, Component, computed, ElementRef, input, OnDestroy, OnInit, output, signal, viewChild,
} from '@angular/core';

/** How the game ended. */
export type EndOutcome = 'WON' | 'LOST';

/** The sound for each outcome, served from public/sounds/. */
const OUTCOME_SOUNDS: Readonly<Record<EndOutcome, string>> = {
  WON: 'sounds/end-screen.mp3',
  LOST: 'sounds/alphix-game-over-417465.mp3',
};

/**
 * One blood drip hanging from a letter of "You Lost".
 * Drawn in a 30-unit-wide SVG where 40 units = 1em, so the drip scales with the text.
 */
export interface Drip {
  /** Where the stream leaves the letter, from the letter's left edge, in em. */
  x: number;
  /** How far below the baseline the letter's lowest stroke ends, in em ('s' dips under it). */
  y: number;
  /** How far the drip runs, in SVG units (40 = 1em). */
  length: number;
  /** The wavy route the blood takes, starting at (15, 0) under the letter. */
  path: string;
  /** Seconds for one ooze-run-fade cycle. */
  duration: number;
  /** Seconds before the first cycle starts. */
  delay: number;
}

/**
 * Drips for "You Lost" in New Rocker, by letter index: o (1), L (4), o (5), s (6). x and y are
 * the lowest point of each glyph, measured in the browser (the L's curled foot hangs below the line).
 */
const LOST_DRIPS: Readonly<Record<number, Drip>> = {
  1: { x: 0.26, y: 0.026, length: 32, path: 'M15 0 C15 7 20 10 19 16 S14 24 15 28', duration: 3.4, delay: 0.4 },
  4: { x: 0.55, y: 0.23, length: 54, path: 'M15 0 C15 10 9 14 10 22 S20 32 19 40 S14 48 15 50', duration: 4.2, delay: 1.5 },
  5: { x: 0.26, y: 0.026, length: 26, path: 'M15 0 C15 6 18 9 17 14 S13 19 14 22', duration: 3.1, delay: 1 },
  6: { x: 0.2, y: 0.029, length: 42, path: 'M15 0 C15 8 10 12 11 19 S19 29 18 38', duration: 4.5, delay: 2 },
};

/** One stat on the win screen: a pixel icon and a number. */
export interface StatCard {
  /** Read out by screen readers; on screen the icon stands for it. */
  label: string;
  /** The final number the stat counts up to. */
  value: number;
  /** Picture shown before the number, from public/sprites/. */
  icon: string;
}

/**
 * What the hero is doing in the escape scene, in order. Both outcomes start the same:
 * run out of the dungeon towards the camera, look back over the shoulder while running, run on,
 * stop with hands on knees to catch breath, stand up realising the escape worked. Then:
 * - a win: celebrate (jump, smile, thumbs up) over and over;
 * - a loss: relax with a relieved smile, then pink magic pours out of the door, seizes him and
 *   lifts him off his feet, and carries him struggling through the air back up the path into the
 *   hall (the camera following), and the door slams shut behind him.
 */
export type HeroPhase =
  | 'run' | 'look' | 'run-on' | 'rest' | 'realise' | 'cheer'
  | 'relief' | 'grabbed' | 'carried' | 'taken';

type Timeline = ReadonlyArray<readonly [HeroPhase, number]>;

/** When each phase of a win starts, in milliseconds after the screen opens. Kept in step with the CSS. */
export const HERO_TIMELINE: Timeline = [
  ['run', 0],
  ['look', 1500],
  ['run-on', 2500],
  ['rest', 4200],
  ['realise', 6200],
  ['cheer', 6900],
];

/**
 * The same for a loss. The magic streams out of the door at MAGIC_AT and seizes him at GRAB_AT;
 * he is lifted into the air, then carried back to the door, which slams shut at 10.7s (CSS).
 */
export const GRAB_AT = 7700;
export const LOST_TIMELINE: Timeline = [
  ...HERO_TIMELINE.slice(0, 5),
  ['relief', 6800],
  ['grabbed', GRAB_AT],
  ['carried', 8400],
  ['taken', 10600],
];

/** When the hero stops running; on a win the title, cards and buttons appear from then on. */
export const STOP_AT = 4200;

/** When the pink magic streams out of the door, in milliseconds; it reaches him at GRAB_AT. */
export const MAGIC_AT = 7300;

/** Where the magic pours out of the doorway, in the picture's pixels (640 x 270). */
const MAGIC_FROM = [380, 112] as const;

/** On a loss the text, stats and buttons wait until the door has slammed shut behind him. */
export const LOST_REVEAL_AT = 11600;

/** Milliseconds after the cards come in before the first one starts counting. */
export const COUNT_LEAD = 600;
/** Milliseconds before the first card starts counting on a win: just after the hero stops running. */
export const COUNT_START_DELAY = STOP_AT + COUNT_LEAD;
/** Milliseconds one stat takes to count from 0 to its number. */
export const COUNT_DURATION = 1800;
/** Milliseconds between one card finishing and the next one starting. */
export const COUNT_GAP = 300;
/** Milliseconds between two steps of the count. */
const COUNT_STEP = 30;

@Component({
  imports: [],
  selector: 'app-end-screen',
  styleUrl: './end-screen.component.css',
  templateUrl: './end-screen.component.html',
})
export class EndScreenComponent implements OnInit, OnDestroy {
  readonly outcome = input.required<EndOutcome>();
  /** Turns played; shown on the win screen. */
  readonly turns = input(0);
  /** Gems picked up; shown on the win screen. */
  readonly gems = input(0);
  /** Lives lost during the game; shown on the win screen. */
  readonly timesDied = input(0);
  readonly restart = output<void>();
  readonly quit = output<void>();

  protected readonly message = computed(() => (this.outcome() === 'WON' ? 'You Won' : 'You Lost'));
  protected readonly restartLabel = computed(() => (this.outcome() === 'WON' ? 'Restart' : 'Try again'));

  /** The win screen's cards, in the order they count up. */
  protected readonly stats = computed<StatCard[]>(() => [
    { label: 'Turns', value: this.turns(), icon: 'sprites/stat-feet.png' },
    // On a loss the gem is smeared with blood.
    { label: 'Gems', value: this.gems(), icon: this.outcome() === 'LOST' ? 'sprites/stat-gem-bloody.png' : 'sprites/gem.png' },
    { label: 'Times died', value: this.timesDied(), icon: 'sprites/stat-skull.png' },
  ]);

  /** How many cards have appeared so far. */
  protected readonly cardsShown = signal(0);
  /** The number each card shows right now, while it counts up. */
  protected readonly counts = signal<number[]>([0, 0, 0]);
  /** What the hero is doing now in the win scene. */
  protected readonly phase = signal<HeroPhase>('run');
  /** Whether the title, cards and buttons are showing; they come in once the hero stops running. */
  protected readonly revealed = signal(false);

  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  private readonly world = viewChild<ElementRef<HTMLElement>>('world');
  private readonly runner = viewChild<ElementRef<HTMLElement>>('runner');
  private readonly magic = viewChild<ElementRef<SVGSVGElement>>('magic');
  /** When the scene started, by performance.now(). */
  private startedAt = 0;
  private magicFrame = 0;

  constructor() {
    afterNextRender(() => {
      if (this.outcome() === 'LOST' && !this.reducedMotion()) {
        this.magicFrame = requestAnimationFrame(this.drawMagic);
      }
    });
  }

  protected soundMuted = false;
  private audio?: HTMLAudioElement;

  /** The drip hanging from the letter at this index, if any; only a loss drips blood. */
  protected dripAt(index: number): Drip | undefined {
    return this.outcome() === 'LOST' ? LOST_DRIPS[index] : undefined;
  }

  ngOnInit(): void {
    this.playOutcomeSound();
    this.playScene();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.magicFrame);
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.stopWaitingForGesture();
    this.audio?.pause();
    this.audio = undefined;
  }

  /** Toggle the end-screen sound on or off. */
  protected toggleSound(): void {
    this.soundMuted = !this.soundMuted;

    if (!this.audio) {
      this.playOutcomeSound();
      return;
    }

    this.audio.muted = this.soundMuted;

    // If autoplay was blocked, the user's click gives the browser permission to start playback.
    if (!this.soundMuted) {
      this.audio.play().catch(() => undefined);
    }
  }

  /**
   * Plays the escape: the hero runs out of the dungeon and stops; on a win he celebrates, on a loss
   * the magic takes him back inside. The panel appears once he stops (win) or once the door has
   * shut on him (loss), and the stats count up one after the other. With reduced motion the scene
   * starts at its end and everything shows at once with its final number.
   */
  private playScene(): void {
    const won = this.outcome() === 'WON';
    const timeline = won ? HERO_TIMELINE : LOST_TIMELINE;
    const finals = this.stats().map((stat) => stat.value);
    this.startedAt = performance.now();
    if (this.reducedMotion()) {
      this.phase.set(timeline[timeline.length - 1][0]);
      this.revealed.set(true);
      this.cardsShown.set(finals.length);
      this.counts.set(finals);
      return;
    }

    for (const [phase, at] of timeline) {
      if (at > 0) {
        this.later(() => this.phase.set(phase), at);
      }
    }
    const revealAt = won ? STOP_AT : LOST_REVEAL_AT;
    this.later(() => this.revealed.set(true), revealAt);

    const steps = Math.ceil(COUNT_DURATION / COUNT_STEP);
    const countCard = (card: number): void => {
      if (card === finals.length) {
        return;
      }
      this.cardsShown.set(card + 1);
      const tick = (step: number): void => {
        // Ease in: slow at first, picking up speed, rushing to the number at the end.
        const progress = (step / steps) ** 2.2;
        this.counts.update((counts) =>
          counts.map((count, i) => (i === card ? Math.round(finals[card] * progress) : count)),
        );
        if (step < steps) {
          this.later(() => tick(step + 1), COUNT_STEP);
        } else {
          this.later(() => countCard(card + 1), COUNT_GAP);
        }
      };
      tick(0);
    };
    this.later(() => countCard(0), revealAt + COUNT_LEAD);
  }

  private reducedMotion(): boolean {
    return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Draws the magic for this frame: three pink streams twisting round each other from the door
   * to the middle of his body. Hidden before MAGIC_AT; then they reach out to him, and from
   * GRAB_AT they hold him wherever the CSS animation has lifted and carried him. Gone once he has
   * been taken inside.
   */
  private readonly drawMagic = (now: number): void => {
    this.magicFrame = requestAnimationFrame(this.drawMagic);
    const svg = this.magic()?.nativeElement;
    const world = this.world()?.nativeElement;
    const runner = this.runner()?.nativeElement;
    const body = runner?.querySelector<HTMLElement>('.hero-jump');
    const elapsed = now - this.startedAt;
    if (!svg || !world || !runner || !body) {
      return;
    }
    const phase = this.phase();
    if (elapsed < MAGIC_AT || phase === 'taken') {
      svg.style.visibility = 'hidden';
      if (phase === 'taken') {
        cancelAnimationFrame(this.magicFrame);
      }
      return;
    }

    // The middle of his body, in the picture's pixels: the runner box stands on (left, top), is
    // scaled round that point, and the body inside it is lifted by its own translate.
    const style = getComputedStyle(runner);
    const px = 640 / world.offsetWidth;
    const x = parseFloat(style.left) * px;
    const y = parseFloat(style.top) * px;
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    const scale = parseFloat(style.scale) || 1;
    // The lift comes back as pixels or as a percentage of his height, depending on the browser.
    const height = runner.offsetHeight;
    const raised = getComputedStyle(body).translate.split(' ')[1] ?? '0';
    const lift = (parseFloat(raised) || 0) * (raised.endsWith('%') ? height / 100 : 1);
    const tx = x;
    const ty = y + (lift - height * 0.5) * px * scale;

    const [fx, fy] = MAGIC_FROM;
    const reach = 1 - (1 - Math.min((elapsed - MAGIC_AT) / (GRAB_AT - MAGIC_AT), 1)) ** 3;
    const dx = (tx - fx) * reach;
    const dy = (ty - fy) * reach;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const amp = Math.min(6, length * 0.12);
    svg.style.visibility = 'visible';
    svg.querySelectorAll('g.strand').forEach((strand, i) => {
      // A wave along the stream, pinned at both ends, rolling over time; each strand out of step.
      let d = '';
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const wave = Math.sin(t * Math.PI * 3 - elapsed / 120 + (i * Math.PI * 2) / 3) * amp * Math.sin(t * Math.PI);
        d += `${k ? 'L' : 'M'}${(fx + dx * t + nx * wave).toFixed(1)} ${(fy + dy * t + ny * wave).toFixed(1)} `;
      }
      strand.querySelectorAll('path').forEach((path) => path.setAttribute('d', d));
    });
  };

  /** setTimeout that is cancelled if the screen goes away first. */
  private later(action: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      action();
    }, delay);
    this.timers.add(timer);
  }

  private playOutcomeSound(): void {
    this.audio = new Audio(OUTCOME_SOUNDS[this.outcome()]);
    this.audio.volume = 0.6;
    this.audio.muted = this.soundMuted;
    this.audio.play().catch(() => this.waitForGesture());
  }

  /**
   * The browser blocked autoplay because the player has not clicked or pressed a key on the page yet.
   * Start the sound on their first click or key press anywhere, which the browser allows.
   */
  private waitForGesture(): void {
    if (!this.audio) {
      return;
    }
    this.stopWaitingForGesture();
    document.addEventListener('pointerdown', this.playAfterGesture, true);
    document.addEventListener('keydown', this.playAfterGesture, true);
  }

  private stopWaitingForGesture(): void {
    document.removeEventListener('pointerdown', this.playAfterGesture, true);
    document.removeEventListener('keydown', this.playAfterGesture, true);
  }

  private readonly playAfterGesture = (): void => {
    this.stopWaitingForGesture();
    if (this.audio && !this.soundMuted) {
      this.audio.play().catch(() => undefined);
    }
  };
}
