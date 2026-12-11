import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { GameEvent, GameStatus, Hud } from '../../models';
import { GEM_TILE } from '../maze-board/maze-tiles';

/** How often the on-screen clock is refreshed between two server updates. */
const TICK_MILLIS = 250;
/** How long the HUD flashes red after a life is lost. */
const FLASH_MILLIS = 600;

/** The eight compass points, clockwise from north. */
const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

const STATUS_LABELS: Record<GameStatus, string> = {
  IN_PROGRESS: 'Playing',
  PAUSED: 'Paused',
  WON: 'You escaped!',
  LOST: 'Game over',
};

/**
 * Formats a duration as m:ss, or h:mm:ss from one hour on. Anything that is not a positive
 * finite number (negative, NaN, Infinity) shows as 0:00, so a bad value can never reach the screen.
 *
 * @param milliseconds the duration in milliseconds
 * @returns the formatted time, for example "1:05" or "1:02:05"
 */
export function formatElapsed(milliseconds: number): string {
  const totalSeconds =
    Number.isFinite(milliseconds) && milliseconds > 0 ? Math.floor(milliseconds / 1000) : 0;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * Names the compass point closest to a bearing, for example 100 gives "E".
 * Bearings outside 0-360 (such as -90) are wrapped around first.
 *
 * @param degrees bearing in degrees clockwise from north
 * @returns one of N, NE, E, SE, S, SW, W, NW
 */
export function compassPoint(degrees: number): string {
  const wrapped = ((degrees % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(wrapped / 45) % 8];
}

/** The most lives the hero can have (the server caps it at 5), so the HUD shows 5 hearts. */
export const MAX_LIVES = 5;

/** How fast the heart beats: calmer with more lives, frantic with one left, still at none. */
export type Danger = 'calm' | 'uneasy' | 'critical' | 'dead';

/**
 * The heart's mood for a number of lives: 4-5 calm, 2-3 uneasy, 1 critical, 0 or less dead.
 *
 * @param lives the hero's lives
 * @returns the danger level the heart animation shows
 */
export function dangerFor(lives: number): Danger {
  if (lives <= 0) {
    return 'dead';
  }
  if (lives === 1) {
    return 'critical';
  }
  return lives <= 3 ? 'uneasy' : 'calm';
}

/**
 * The heads-up display: a row of 5 hearts (one per life), a compass to the nearest
 * exit, time, turn, gems, position, level, the game status, and Pause / Resume / Restart / Quit
 * icons. Quit asks "Quit this game?" first, so one slip of the mouse cannot throw a game away.
 *
 * It is a presentational ("dumb") component. It shows what the server reported and tells its
 * parent when a button is clicked (through outputs); the parent calls the server. It decides
 * nothing about the game: lives, bearing, status and events all come from the server.
 *
 * The art comes from public/sprites/hud-*.png, drawn by client/tools/sprites/hud_sprites.py.
 */
@Component({
  selector: 'app-hud',
  styleUrl: './hud.component.css',
  templateUrl: './hud.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HudComponent {
  /** HUD values from the server (GET /api/games/{id}/hud). */
  readonly hud = input.required<Hud>();
  /** Events of the last turn (GameState.events); a LifeLost event makes the panel flash red. */
  readonly events = input<GameEvent[]>([]);
  /** Game status from the server; decides which buttons are shown and whether the clock ticks. */
  readonly status = input<GameStatus>('IN_PROGRESS');
  /** Elapsed time as of the last server response, in milliseconds (GameState.elapsedMillis). */
  readonly elapsedMillis = input(0);

  /** The player clicked Pause. */
  readonly pauseClicked = output<void>();
  /** The player clicked Resume. */
  readonly resumeClicked = output<void>();
  /** The player clicked Restart. */
  readonly restartClicked = output<void>();
  /** The player clicked Quit and then confirmed it. */
  readonly quitClicked = output<void>();

  /** The gem's tile in the board's sprite atlas, so the HUD shows the same gem as the board. */
  protected readonly gemTile = GEM_TILE;

  /** True while the HUD asks "Quit this game?" in place of its buttons. */
  protected readonly confirmingQuit = signal(false);

  /** Time shown on screen: the server's value on every update, ticking locally in between. */
  protected readonly displayedMillis = signal(0);
  protected readonly timeText = computed(() => formatElapsed(this.displayedMillis()));

  protected readonly isRunning = computed(() => this.status() === 'IN_PROGRESS');
  protected readonly isPaused = computed(() => this.status() === 'PAUSED');
  protected readonly statusLabel = computed(() => STATUS_LABELS[this.status()]);

  /** The 5 hearts of the lives row: true for a life the hero still has, false for a lost one. */
  protected readonly hearts = computed(() =>
    Array.from({ length: MAX_LIVES }, (_, i) => i < this.hud().lives),
  );
  /** How the last red heart beats, from the number of lives. */
  protected readonly danger = computed(() => dangerFor(this.hud().lives));

  protected readonly compassTransform = computed(() => `rotate(${this.hud().bearingDegrees}deg)`);
  protected readonly compassText = computed(() => {
    const bearing = this.hud().bearingDegrees;
    return `${compassPoint(bearing)} (${Math.round(bearing)}°)`;
  });

  /** True for a moment after a turn in which a life was lost: the heart that went dark shakes. */
  protected readonly lifeLostFlash = signal(false);
  /** True for a moment after a turn in which a gem was collected: the heart that lit up pops. */
  protected readonly gemPop = signal(false);

  /** The Quit button: asks first. */
  protected askQuit(): void {
    this.confirmingQuit.set(true);
  }

  /** "Quit" in the question: tells the parent, which ends the game. */
  protected confirmQuit(): void {
    this.confirmingQuit.set(false);
    this.quitClicked.emit();
  }

  /** "Stay" in the question: back to the buttons, nothing happens. */
  protected cancelQuit(): void {
    this.confirmingQuit.set(false);
  }

  private flashTimer: ReturnType<typeof setTimeout> | undefined;
  private popTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    // Elapsed time: always start from the server's value, and while the game runs keep the
    // clock moving locally. The effect re-runs (and the old interval is cleared) whenever a
    // new server value or status arrives, so the screen can never drift away from the server.
    effect((onCleanup) => {
      const serverMillis = this.elapsedMillis();
      this.displayedMillis.set(serverMillis);
      if (this.isRunning()) {
        const startedAt = Date.now();
        const timer = setInterval(
          () => this.displayedMillis.set(serverMillis + (Date.now() - startedAt)),
          TICK_MILLIS,
        );
        onCleanup(() => clearInterval(timer));
      }
    });

    // React to what the server says happened in the turn (observer style), not to a guess from
    // the numbers: LifeLost makes the heart shake, GemCollected makes it pop.
    effect(() => {
      const events = this.events();
      if (events.some((event) => event.type === 'LifeLost')) {
        this.startFlash();
      }
      if (events.some((event) => event.type === 'GemCollected')) {
        this.startPop();
      }
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.flashTimer);
      clearTimeout(this.popTimer);
    });
  }

  private startFlash(): void {
    clearTimeout(this.flashTimer);
    this.lifeLostFlash.set(true);
    this.flashTimer = setTimeout(() => this.lifeLostFlash.set(false), FLASH_MILLIS);
  }

  private startPop(): void {
    clearTimeout(this.popTimer);
    this.gemPop.set(true);
    this.popTimer = setTimeout(() => this.gemPop.set(false), FLASH_MILLIS);
  }
}
