import { Component, computed, input, OnDestroy, OnInit, output, signal } from '@angular/core';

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

/** Drips for "You Lost", by letter index: o (1), L (4), o (5), s (6). x values sit under each glyph's bottom stroke. */
const LOST_DRIPS: Readonly<Record<number, Drip>> = {
  1: { x: 0.22, y: 0, length: 32, path: 'M15 0 C15 7 20 10 19 16 S14 24 15 28', duration: 3.4, delay: 0.4 },
  4: { x: 0.09, y: 0, length: 54, path: 'M15 0 C15 10 9 14 10 22 S20 32 19 40 S14 48 15 50', duration: 4.2, delay: 1.5 },
  5: { x: 0.14, y: 0, length: 26, path: 'M15 0 C15 6 18 9 17 14 S13 19 14 22', duration: 3.1, delay: 1 },
  6: { x: 0.16, y: 0.06, length: 42, path: 'M15 0 C15 8 10 12 11 19 S19 29 18 38', duration: 4.5, delay: 2 },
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
 * What the hero is doing in the win scene, in order:
 * run out of the dungeon towards the camera, look back over the shoulder while running, run on,
 * stop with hands on knees to catch breath, stand up realising the escape worked, then celebrate
 * (jump, smile, thumbs up) over and over.
 */
export type HeroPhase = 'run' | 'look' | 'run-on' | 'rest' | 'realise' | 'cheer';

/** When each phase starts, in milliseconds after the win screen opens. Kept in step with the CSS. */
export const HERO_TIMELINE: ReadonlyArray<readonly [HeroPhase, number]> = [
  ['run', 0],
  ['look', 1500],
  ['run-on', 2500],
  ['rest', 4200],
  ['realise', 6200],
  ['cheer', 6900],
];

/** When the hero stops running; the title, cards and buttons appear from then on. */
export const STOP_AT = 4200;

/** Milliseconds before the first card starts counting: just after the hero stops running. */
export const COUNT_START_DELAY = STOP_AT + 600;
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
    { label: 'Gems', value: this.gems(), icon: 'sprites/gem.png' },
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

  protected soundMuted = false;
  private audio?: HTMLAudioElement;

  /** The drip hanging from the letter at this index, if any; only a loss drips blood. */
  protected dripAt(index: number): Drip | undefined {
    return this.outcome() === 'LOST' ? LOST_DRIPS[index] : undefined;
  }

  ngOnInit(): void {
    this.playOutcomeSound();
    if (this.outcome() === 'WON') {
      this.playScene();
    }
  }

  ngOnDestroy(): void {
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
   * Plays the escape: the hero runs out of the dungeon, stops, then celebrates. Once the hero stops,
   * the panel appears and the cards count up one after the other. With reduced motion the hero is
   * already celebrating and everything shows at once with its final number.
   */
  private playScene(): void {
    const finals = this.stats().map((stat) => stat.value);
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      this.phase.set('cheer');
      this.revealed.set(true);
      this.cardsShown.set(finals.length);
      this.counts.set(finals);
      return;
    }

    for (const [phase, at] of HERO_TIMELINE) {
      if (at > 0) {
        this.later(() => this.phase.set(phase), at);
      }
    }
    this.later(() => this.revealed.set(true), STOP_AT);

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
    this.later(() => countCard(0), COUNT_START_DELAY);
  }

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
