import { Component, computed, input, OnDestroy, OnInit, output } from '@angular/core';

/** Where the sound file is served from (the file lives in public/sounds/). */
const END_SCREEN_SOUND = 'sounds/end-screen.mp3';

/** How the game ended. */
export type EndOutcome = 'WON' | 'LOST';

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

  protected soundMuted = false;
  private audio?: HTMLAudioElement;

  ngOnInit(): void {
    this.playOutcomeSound();
  }

  ngOnDestroy(): void {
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

  private playOutcomeSound(): void {
    this.audio = new Audio(END_SCREEN_SOUND);
    this.audio.volume = 0.6;
    this.audio.muted = this.soundMuted;
    this.audio.play().catch(() => undefined);
  }
}
