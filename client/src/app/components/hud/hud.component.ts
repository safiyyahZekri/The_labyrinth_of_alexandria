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

/**
 * The heads-up display: lives, position, turn, gems, level, a compass arrow towards the nearest
 * exit, the elapsed time, and the Pause / Resume / Restart buttons.
 *
 * It is a presentational ("dumb") component. It shows what the server reported and tells its
 * parent when a button is clicked (through outputs); the parent calls the server. It decides
 * nothing about the game: lives, bearing, status and events all come from the server.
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

  /** Time shown on screen: the server's value on every update, ticking locally in between. */
  protected readonly displayedMillis = signal(0);
  protected readonly timeText = computed(() => formatElapsed(this.displayedMillis()));

  protected readonly isRunning = computed(() => this.status() === 'IN_PROGRESS');
  protected readonly isPaused = computed(() => this.status() === 'PAUSED');
  protected readonly statusLabel = computed(() => STATUS_LABELS[this.status()]);

  /** One entry per life, so the template can draw one heart each. */
  protected readonly hearts = computed(() => Array.from({ length: Math.max(0, this.hud().lives) }));

  protected readonly compassTransform = computed(() => `rotate(${this.hud().bearingDegrees}deg)`);
  protected readonly compassText = computed(() => {
    const bearing = this.hud().bearingDegrees;
    return `${compassPoint(bearing)} (${Math.round(bearing)}°)`;
  });

  /** True for a moment after a turn in which a life was lost, to flash the panel red. */
  protected readonly lifeLostFlash = signal(false);

  private flashTimer: ReturnType<typeof setTimeout> | undefined;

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

    // Flash red when the events of a turn contain a LifeLost (observer style: react to what
    // the server says happened, not to a guess from the numbers).
    effect(() => {
      if (this.events().some((event) => event.type === 'LifeLost')) {
        this.startFlash();
      }
    });

    inject(DestroyRef).onDestroy(() => clearTimeout(this.flashTimer));
  }

  private startFlash(): void {
    clearTimeout(this.flashTimer);
    this.lifeLostFlash.set(true);
    this.flashTimer = setTimeout(() => this.lifeLostFlash.set(false), FLASH_MILLIS);
  }
}
