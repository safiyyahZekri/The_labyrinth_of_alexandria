/** Where the player's sound choice is kept between visits. */
export const SOUND_KEY = 'labyrinth.sound';

/** The menu music, looped. */
export const MUSIC_URL = '/sounds/startmenumusic.mp3';

/** How loud the music plays, from 0 to 1. */
const VOLUME = 0.5;

/**
 * The menu music (public/sounds/startmenumusic.mp3, looped and faded in and out), and a short
 * click for the menu buttons made with the Web Audio API. MenuMusicService owns the one player.
 *
 * Browsers only let sound start after the player has interacted with the page, so start() must be
 * called from a click or key press. Where there is no audio (as in tests) it does nothing.
 */
export class StartMusic {
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private fade: ReturnType<typeof setInterval> | null = null;
  private on = false;

  /** Whether the player wants sound: on unless they turned it off. */
  get enabled(): boolean {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  }

  set enabled(on: boolean) {
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // Storage may be blocked; the choice then lasts only for this page.
    }
  }

  get playing(): boolean {
    return this.on;
  }

  start(): void {
    if (this.on || typeof Audio === 'undefined') {
      return;
    }
    this.on = true;
    if (typeof AudioContext !== 'undefined') {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
    }
    const audio = (this.audio ??= Object.assign(new Audio(MUSIC_URL), { loop: true, volume: 0 }));
    Promise.resolve()
      .then(() => audio.play())
      .then(
        () => this.fadeTo(VOLUME, 1500),
        // Refused (no interaction yet) or not supported: try again at the next click or key.
        () => (this.on = false),
      );
  }

  stop(): void {
    if (!this.on) {
      return;
    }
    this.on = false;
    this.fadeTo(0, 400, () => this.audio?.pause());
  }

  /** Stops for good and lets the browser free the audio. */
  dispose(): void {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) {
      setTimeout(() => void ctx.close(), 600);
    }
  }

  /** A short wooden click for menu buttons; silent until the music has been started once. */
  click(): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) {
      return;
    }
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.08);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /** Moves the music's volume to the target over the given time, then calls done. */
  private fadeTo(target: number, millis: number, done?: () => void): void {
    const audio = this.audio;
    if (this.fade !== null) {
      clearInterval(this.fade);
      this.fade = null;
    }
    if (!audio) {
      return;
    }
    const from = audio.volume;
    const began = Date.now();
    this.fade = setInterval(() => {
      const t = Math.min((Date.now() - began) / millis, 1);
      audio.volume = from + (target - from) * t;
      if (t === 1) {
        clearInterval(this.fade!);
        this.fade = null;
        done?.();
      }
    }, 30);
  }
}
