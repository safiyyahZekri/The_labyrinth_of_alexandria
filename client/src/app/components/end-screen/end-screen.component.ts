import { Component, computed, inject, input, OnDestroy, OnInit, output } from '@angular/core';
import { SoundSettingsService } from '../../services/sound-settings.service';

/** How the game ended. */
export type EndOutcome = 'WON' | 'LOST';

/** The sound for each outcome, served from public/sounds/. */
const OUTCOME_SOUNDS: Readonly<Record<EndOutcome, string>> = {
  WON: 'sounds/end-of-an-era.ogg',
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

@Component({
  imports: [],
  selector: 'app-end-screen',
  styleUrl: './end-screen.component.css',
  templateUrl: './end-screen.component.html',
})
export class EndScreenComponent implements OnInit, OnDestroy {
  readonly outcome = input.required<EndOutcome>();
  readonly restart = output<void>();
  readonly quit = output<void>();

  protected readonly message = computed(() => (this.outcome() === 'WON' ? 'You Won' : 'You Lost'));
  protected readonly restartLabel = computed(() => (this.outcome() === 'WON' ? 'Restart' : 'Try again'));

  private readonly settings = inject(SoundSettingsService);

  /** Muted when the player turned end screen sounds off; the mute button changes that choice. */
  protected soundMuted = !this.settings.end();
  private audio?: HTMLAudioElement;

  /** The drip hanging from the letter at this index, if any; only a loss drips blood. */
  protected dripAt(index: number): Drip | undefined {
    return this.outcome() === 'LOST' ? LOST_DRIPS[index] : undefined;
  }

  ngOnInit(): void {
    this.playOutcomeSound();
  }

  ngOnDestroy(): void {
    this.stopWaitingForGesture();
    this.audio?.pause();
    this.audio = undefined;
  }

  /** Toggle the end-screen sound on or off, and remember it as the player's end screen choice. */
  protected toggleSound(): void {
    this.soundMuted = !this.soundMuted;
    this.settings.set('end', !this.soundMuted);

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
