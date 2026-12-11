import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { LifeLossCause } from '../../models/position';
import { MAZE_DEATH_ENDS_AT, MAZE_ESCAPE_ENDS_AT, MazeDeathSceneComponent } from '../maze-death-scene/maze-death-scene.component';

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
  /** How a number of it is written; plain digits if not given. */
  format?: (value: number) => string;
}

/** Seconds as the time on a clock: 0:07, 3:25, or 1:02:09 past an hour. */
export function formatTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${ss}` : `${minutes}:${ss}`;
}

/**
 * What the hero is doing in the win's escape scene, in order: run out of the dungeon towards the
 * camera, look back over the shoulder while running, run on, stop with hands on knees to catch
 * breath, stand up realising the escape worked, then celebrate (jump, smile, thumbs up) over and
 * over. (A loss plays the maze death scene instead.)
 */
export type HeroPhase = 'run' | 'look' | 'run-on' | 'rest' | 'realise' | 'cheer';

type Timeline = ReadonlyArray<readonly [HeroPhase, number]>;

/**
 * A win opens in the maze for this long: he runs into the exit and light bursts over the screen
 * (the maze scene's escape mode). Then the escape scene comes in out of the light, and everything
 * below counts from then.
 */
export const WIN_PRELUDE = MAZE_ESCAPE_ENDS_AT;

/**
 * When each phase of the win's escape scene starts, in milliseconds after that scene comes in
 * (WIN_PRELUDE after the screen opens). Kept in step with the CSS.
 */
export const HERO_TIMELINE: Timeline = [
  ['run', 0],
  ['look', 1500],
  ['run-on', 2500],
  ['rest', 4200],
  ['realise', 6200],
  ['cheer', 6900],
];

/** When the hero stops running, after the escape scene comes in; the title, cards and buttons appear then. */
export const STOP_AT = 4200;

/** On a loss the text, stats and buttons wait until the maze death scene is over. */
export const LOST_REVEAL_AT = MAZE_DEATH_ENDS_AT;

/** Milliseconds after the cards come in before the first one starts counting. */
export const COUNT_LEAD = 600;
/** Milliseconds after the screen opens before the first card starts counting on a win: just after the hero stops running. */
export const COUNT_START_DELAY = WIN_PRELUDE + STOP_AT + COUNT_LEAD;
/** Milliseconds one stat takes to count from 0 to its number. */
export const COUNT_DURATION = 1800;
/** Milliseconds between one card finishing and the next one starting. */
export const COUNT_GAP = 300;
/** Milliseconds between two steps of the count. */
const COUNT_STEP = 30;

/** Keys that skip the scene straight to the result (as long as no button has the focus). */
const SKIP_KEYS: ReadonlySet<string> = new Set([' ', 'Enter', 'Escape']);

@Component({
  host: { '(document:keydown)': 'onKeyDown($event)' },
  imports: [MazeDeathSceneComponent],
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
  /** Time spent playing, in milliseconds (the game's elapsedMillis); shown in whole seconds. */
  readonly timeMillis = input(0);
  /** What took the hero's last life; the loss scene shows him dying that way. */
  readonly deathCause = input<LifeLossCause>('ENEMY');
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
    { label: 'Time', value: Math.round(this.timeMillis() / 1000), icon: 'sprites/stat-hourglass.png', format: formatTime },
  ]);

  /** A stat's number as it is written, e.g. the time as 3:25. */
  protected written(stat: StatCard, value: number): string {
    return stat.format ? stat.format(value) : String(value);
  }

  /** How many cards have appeared so far. */
  protected readonly cardsShown = signal(0);
  /** The number each card shows right now, while it counts up. */
  protected readonly counts = signal<number[]>([0, 0, 0, 0]);
  /** What the hero is doing now in the win scene. */
  protected readonly phase = signal<HeroPhase>('run');
  /** Whether the title, cards and buttons are showing; they come in once the hero stops running. */
  protected readonly revealed = signal(false);
  /** Whether a win's maze opening (the run into the exit and the burst of light) is over. */
  private readonly preludeOver = signal(false);
  /** On a win, whether the maze opening is still on (never with reduced motion). */
  protected readonly prelude = computed(
    () => this.outcome() === 'WON' && !this.preludeOver() && !this.reducedMotion(),
  );

  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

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
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.stopWaitingForGesture();
    this.audio?.pause();
    this.audio = undefined;
  }

  /**
   * Skips the scene straight to the result: the scene jumps to its last frame (its endless loops,
   * like a flickering torch, carry on) and the text, the stats with their final numbers and the
   * buttons show at once.
   */
  protected skip(): void {
    if (this.revealed()) {
      return;
    }
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    const finals = this.stats().map((stat) => stat.value);
    if (this.outcome() === 'WON') {
      this.preludeOver.set(true);
      this.phase.set('cheer');
    }
    this.revealed.set(true);
    this.cardsShown.set(finals.length);
    this.counts.set(finals);
    // Once the scene skipped to is on the page (a win's escape scene only comes in now), jump its
    // animations to their end.
    afterNextRender(() => this.finishAnimations(), { injector: this.injector });
  }

  /** Jumps the scene's animations to their last frame; the endless loops carry on. */
  private finishAnimations(): void {
    for (const animation of this.host.nativeElement.getAnimations?.({ subtree: true }) ?? []) {
      if (animation.effect?.getComputedTiming().iterations !== Infinity) {
        animation.finish();
      }
    }
  }

  /** Space, Enter or Esc skips the scene, unless a button has the focus (it gets the key instead). */
  protected onKeyDown(event: KeyboardEvent): void {
    if (this.revealed() || !SKIP_KEYS.has(event.key) || event.repeat) {
      return;
    }
    if (event.target instanceof HTMLButtonElement) {
      return;
    }
    event.preventDefault();
    this.skip();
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
   * Plays the scene: on a win he runs out of the maze into a burst of light (the maze scene's escape
   * mode, WIN_PRELUDE), then out of the dungeon, stops and celebrates (phases set here, drawn by the
   * CSS); a loss's maze scene runs on its own CSS. The panel appears once he
   * stops (win) or once the maze scene is over (loss), and the stats count up one after the other.
   * With reduced motion the scene starts at its end and everything shows at once with its final
   * number.
   */
  private playScene(): void {
    const won = this.outcome() === 'WON';
    const timeline = won ? HERO_TIMELINE : [];
    const finals = this.stats().map((stat) => stat.value);
    if (this.reducedMotion()) {
      this.phase.set(won ? 'cheer' : 'run');
      this.revealed.set(true);
      this.cardsShown.set(finals.length);
      this.counts.set(finals);
      return;
    }

    // The escape scene, and its timeline, start once the maze opening is over.
    const start = won ? WIN_PRELUDE : 0;
    if (won) {
      this.later(() => this.preludeOver.set(true), WIN_PRELUDE);
    }
    for (const [phase, at] of timeline) {
      if (at > 0) {
        this.later(() => this.phase.set(phase), start + at);
      }
    }
    const revealAt = won ? start + STOP_AT : LOST_REVEAL_AT;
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
