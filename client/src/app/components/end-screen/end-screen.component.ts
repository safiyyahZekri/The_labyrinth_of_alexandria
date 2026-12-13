import {
  afterNextRender, Component, computed, ElementRef, inject, Injector, input, OnDestroy, OnInit, output, signal,
} from '@angular/core';
import { LifeLossCause } from '../../models/position';
import { SoundSettingsService } from '../../services/sound-settings.service';
import { MAZE_DEATH_ENDS_AT, MAZE_ESCAPE_ENDS_AT, MazeDeathSceneComponent } from '../maze-death-scene/maze-death-scene.component';

/** How the game ended. */
export type EndOutcome = 'WON' | 'LOST';

/**
 * The win music, from public/sounds/. A loss has no music: its maze scene's own sounds (his steps,
 * his breathing, his death) carry it.
 */
const WIN_MUSIC = 'sounds/end-of-an-era.ogg';

/** The thunder that goes with the win's castle scene's lightning, from public/sounds/. */
const THUNDER_SOUND = 'sounds/thunder-clap.mp3';

/** The steel door slamming shut, from public/sounds/. */
const SLAM_SOUND = 'sounds/door-slam.mp3';

/** How much louder than its file the slam plays (it shakes the screen); a limiter keeps it clean. */
const SLAM_GAIN = 4;

/** Seconds the steel door takes to fall before it lands (70% of its 0.45s door-slam animation, in the CSS). */
const DOOR_FALL = 0.315;

/**
 * A win's maze opening, in seconds from when he starts running (the maze scene's escape-run): his
 * footsteps, as a foot lands. His run (hero-maze.png row 0, 0.1s a frame) has both feet down in
 * its 2nd and 4th frames, a footfall every 0.2s from 0.1s, all the way to the exit, the last
 * over as...
 */
const ESCAPE_STEPS = [0.1, 0.3, 0.5, 0.7, 0.9];
/** ...he reaches the exit and his breath of relief, "phew", is heard alone. */
const ESCAPE_PHEW_AT = 1.05;

/**
 * The player's recording of running, from public/sounds/. Its steps are further apart than his
 * (0.29s), so single steps are cut out of it and each played as one of his feet lands: these
 * clean ones, where each starts in the recording, a different one for each of his steps.
 */
const RUN_SOUND = 'sounds/running.mp3';
const RUN_STEPS_FROM = [0.21, 0.49, 1.08, 1.37, 1.94];
/** Where every step in the running recording starts, for runs with more steps than the win's. */
const RUN_STEP_STARTS = [
  0.21, 0.49, 0.79, 1.08, 1.37, 1.66, 1.94, 2.25, 2.53, 2.78, 3.1, 3.37, 3.68, 3.97, 4.26, 4.54, 4.83, 5.1, 5.4, 5.71,
];

/**
 * The maze loss, in seconds from its start: his footsteps as he runs up the maze (a foot lands
 * every 0.2s, as in the win's run, until he stops under the exit at 3.88s)...
 */
const MAZE_RUN_STEPS = Array.from({ length: 19 }, (_, i) => 0.1 + 0.2 * i);
/**
 * ...then as he flees into the dead end (an enemy killed him: running again, 4.3s to 5.26s) or
 * backs away from the enemy onto the well (slower, softer steps, 0.15s apart, 4.45s to 5.35s).
 */
const MAZE_FLEE_STEPS: Readonly<Record<LifeLossCause, readonly number[]>> = {
  ENEMY: [4.3, 4.5, 4.7, 4.9, 5.1],
  WELL: [4.525, 4.675, 4.825, 4.975, 5.125, 5.275],
};
const MAZE_FLEE_GAIN: Readonly<Record<LifeLossCause, number>> = { ENEMY: 1.5, WELL: 0.9 };
/**
 * His breathing in the maze loss: panting from the start, all through his run and his flight,
 * until he is stuck: cornered (5.26s, an enemy killed him) or his heel on the well's rim (5.35s).
 */
const MAZE_BREATHING_UNTIL: Readonly<Record<LifeLossCause, number>> = { ENEMY: 5.26, WELL: 5.35 };
const MAZE_BREATHING_GAIN = 3;
/**
 * When he dies in the maze loss: the chaser leaps on him (6.3s) or he hits the bottom of the well
 * (6.25s). The player's death sound plays then, from public/sounds/, its boom on his death, dying
 * away as the eyes open in the dark.
 */
const MAZE_DEATH_SOUND = 'sounds/maze-death.mp3';
const MAZE_DEATH_AT: Readonly<Record<LifeLossCause, number>> = { ENEMY: 6.3, WELL: 6.25 };
const MAZE_DEATH_LENGTH = 4;
const MAZE_DEATH_GAIN = 0.8;

/** How long a step lasts, and how loud: under the "phew", which is the one to hear. */
const STEP_LENGTH = 0.12;
const STEP_GAIN = 1.5;

/**
 * The player's recording of him getting his breath back, from public/sounds/: played while he
 * rests, hands on knees. Its breaths, in for 0.45s then out, come every 0.96s, as his panting does
 * (CSS); the recording starts with a breath in, as his panting does. He rests for 2s, so...
 */
const BREATHING_SOUND = 'sounds/breathing.mp3';
/** ...that much of it, with a slow fade at its end as he stands up, and louder: it is quiet. */
const BREATHING_LENGTH = 2.2;
const BREATHING_FADE = 0.35;
const BREATHING_GAIN = 3.5;

/** The player's own recording of that "phew", from public/sounds/. */
const PHEW_SOUND = 'sounds/phew.m4a';
/** Where in the recording the breath is (it starts 1.08s in and is over by 1.66s), in seconds. */
const PHEW_FROM = 1.06;
const PHEW_LENGTH = 0.6;
/** The recording is quiet: this brings it up to near full volume (the limiter catches the peak). */
const PHEW_GAIN = 5.6;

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
 * over.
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
/** The fewest seconds between two ticks of a counting number, so a fast count does not buzz. */
const TICK_GAP = 0.045;

/** Where Skip moves the scene's animations to, in milliseconds: well past the end of either scene. */
const SKIP_TO = 60_000;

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
  /** What took his last life; the loss scene shows him dying that way in the maze. */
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

  private readonly settings = inject(SoundSettingsService);

  /**
   * Muted when the player turned end screen sounds off (the start screen's settings); the mute
   * button changes that choice. It silences everything here: music, scene sounds and counting.
   */
  protected soundMuted = !this.settings.end();
  private audio?: HTMLAudioElement;
  private thunder?: HTMLAudioElement;
  /** Slams still playing, so they stop with the screen. */
  private readonly slams = new Set<HTMLAudioElement>();
  /**
   * The door's sounds that are made here rather than played from a file (the slide, the boom under
   * the slam) and the boost that makes the slam loud: Web Audio, made on the first door sound, where
   * the browser has it. Everything goes out through one master volume (for mute) and a limiter.
   */
  private audioContext?: AudioContext;
  private master?: GainNode;
  /** The recordings the scenes play, loading as the screen opens, ready when they are needed. */
  private running?: Promise<AudioBuffer | undefined>;
  private phew?: Promise<AudioBuffer | undefined>;
  private breathing?: Promise<AudioBuffer | undefined>;
  private death?: Promise<AudioBuffer | undefined>;
  /** When the last counting tick played, on the Web Audio clock. */
  private lastTick = -Infinity;
  /** Sounds made here that are still to play or playing, so Skip can stop them. */
  private readonly effects = new Set<AudioScheduledSourceNode>();

  /** The drip hanging from the letter at this index, if any; only a loss drips blood. */
  protected dripAt(index: number): Drip | undefined {
    return this.outcome() === 'LOST' ? LOST_DRIPS[index] : undefined;
  }

  ngOnInit(): void {
    // On a win the music waits until he is out of the maze: in it, just his steps and his breath.
    if (!this.prelude()) {
      this.playOutcomeSound();
    } else {
      this.running = this.loadRecording(RUN_SOUND);
      this.phew = this.loadRecording(PHEW_SOUND);
    }
    if (!this.reducedMotion()) {
      this.breathing = this.loadRecording(BREATHING_SOUND);
      if (this.outcome() === 'LOST') {
        this.running = this.loadRecording(RUN_SOUND);
        this.death = this.loadRecording(MAZE_DEATH_SOUND);
      }
    }
    this.playScene();
  }

  ngOnDestroy(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.stopWaitingForGesture();
    this.audio?.pause();
    this.audio = undefined;
    this.thunder?.pause();
    this.thunder = undefined;
    this.slams.forEach((slam) => slam.pause());
    this.slams.clear();
    this.audioContext?.close().catch(() => undefined);
    this.audioContext = undefined;
    this.master = undefined;
  }

  /**
   * An animation started in the castle scene: when it is the screen shaking as the steel door lands
   * (1.82s, and on a loss again at 11.02s once he is inside), the slam goes with it. Not once the
   * result is showing: Skip jumps over the slams, and the finished scene should not bang.
   */
  protected onSceneAnimation(event: AnimationEvent): void {
    if (event.target !== event.currentTarget || !event.animationName.endsWith('slam-shake')) {
      return;
    }
    if (this.soundMuted || this.revealed()) {
      return;
    }
    this.playSlam();
  }

  /**
   * An animation started in a win's maze opening: when he starts running out (escape-run), his
   * footsteps and his breath of relief at the exit are set to play in time with it.
   */
  protected onPreludeAnimation(event: AnimationEvent): void {
    // The dark round his torch runs with him: only the cell he is in counts.
    const runner = event.target instanceof Element && event.target.querySelector('.hero');
    if (!event.animationName.endsWith('escape-run') || !runner || this.soundMuted || this.revealed()) {
      return;
    }
    const audio = this.soundEffects();
    if (!audio) {
      return;
    }
    const now = audio.context.currentTime;
    // At its time in the run, if that is not past yet (a recording slow to load skips what it missed).
    const play = (recording: AudioBuffer, at: number, from: number, length: number, gain: number) => {
      if (!this.revealed() && now + at >= audio.context.currentTime) {
        this.keep([playCut(audio.context, audio.out, recording, now + at, from, length, gain)]);
      }
    };
    this.running?.then((recording) => {
      ESCAPE_STEPS.forEach((at, i) => recording && play(recording, at, RUN_STEPS_FROM[i], STEP_LENGTH, STEP_GAIN));
    });
    this.phew?.then((recording) => recording && play(recording, ESCAPE_PHEW_AT, PHEW_FROM, PHEW_LENGTH, PHEW_GAIN));
  }

  /** Fetches and decodes a recording; undefined if it cannot (no Web Audio, offline...). */
  private async loadRecording(url: string): Promise<AudioBuffer | undefined> {
    const audio = this.soundEffects();
    if (!audio) {
      return undefined;
    }
    try {
      const response = await fetch(url);
      return await audio.context.decodeAudioData(await response.arrayBuffer());
    } catch {
      return undefined;
    }
  }

  /**
   * An animation started in the maze loss: when he starts running up the maze (well-run or
   * trap-run), his footsteps and his breathing are set to play in time with it.
   */
  protected onMazeDeathAnimation(event: AnimationEvent): void {
    // The dark round his torch runs with him: only the cell he is in counts.
    const runner = event.target instanceof Element && event.target.querySelector('.hero');
    const running = event.animationName.endsWith('well-run') || event.animationName.endsWith('trap-run');
    if (!running || !runner || this.soundMuted || this.revealed()) {
      return;
    }
    const audio = this.soundEffects();
    if (!audio) {
      return;
    }
    const now = audio.context.currentTime;
    const cause = this.deathCause();
    // At its time in the scene; if the recording loaded too late for that, it joins in where the
    // scene is now (a step already over is skipped).
    const play = (recording: AudioBuffer, at: number, from: number, length: number, gain: number, out: AudioNode) => {
      const late = Math.max(0, audio.context.currentTime - (now + at));
      if (!this.revealed() && late < length - 0.1) {
        this.keep([playCut(audio.context, out, recording, now + at + late, from + late, length - late, gain)]);
      }
    };
    // His steps ring off the maze's stone walls.
    const echo = mazeEcho(audio.context, audio.out);
    this.running?.then((recording) => {
      if (!recording) {
        return;
      }
      const step = (at: number, i: number, gain: number) =>
        play(recording, at, RUN_STEP_STARTS[i % RUN_STEP_STARTS.length], STEP_LENGTH, gain, echo);
      MAZE_RUN_STEPS.forEach((at, i) => step(at, i, STEP_GAIN));
      MAZE_FLEE_STEPS[cause].forEach((at, i) => step(at, MAZE_RUN_STEPS.length + i, MAZE_FLEE_GAIN[cause]));
    });
    this.breathing?.then((recording) => {
      if (recording) {
        play(recording, 0, 0, MAZE_BREATHING_UNTIL[cause], MAZE_BREATHING_GAIN, audio.out);
      }
    });
    this.death?.then((recording) => {
      if (recording) {
        play(recording, MAZE_DEATH_AT[cause], 0, MAZE_DEATH_LENGTH, MAZE_DEATH_GAIN, audio.out);
      }
    });
  }

  /** Keeps track of sounds made here until they have played, so Skip can stop them. */
  private keep(sources: AudioScheduledSourceNode[]): void {
    for (const source of sources) {
      this.effects.add(source);
      source.addEventListener('ended', () => this.effects.delete(source));
    }
  }

  /**
   * A tick as a counting number goes up, higher as the count speeds up: bright on a win, like
   * coins; dull on a loss, like bone. Not closer together than TICK_GAP.
   */
  private countSound(progress: number, won: boolean): void {
    const audio = this.soundEffects();
    if (!audio || this.soundMuted || audio.context.currentTime - this.lastTick < TICK_GAP) {
      return;
    }
    this.lastTick = audio.context.currentTime;
    this.keep(playTick(audio.context, audio.out, progress, won));
  }

  /** A card has reached its number: a ringing chime on a win, a low bell on a loss. */
  private countDoneSound(won: boolean): void {
    const audio = this.soundEffects();
    if (audio && !this.soundMuted) {
      this.keep(playChime(audio.context, audio.out, won));
    }
  }

  /** The sound for what he starts doing: getting his breath back when he stops to rest. */
  private phaseSound(phase: HeroPhase): void {
    const audio = this.soundEffects();
    if (phase !== 'rest' || !audio || this.soundMuted) {
      return;
    }
    const at = audio.context.currentTime;
    this.breathing?.then((recording) => {
      // Only if it has not missed his rest (it starts with him, or not at all).
      if (recording && !this.revealed() && audio.context.currentTime - at < 0.15) {
        this.keep([playCut(audio.context, audio.out, recording, at, 0, BREATHING_LENGTH, BREATHING_GAIN, BREATHING_FADE)]);
      }
    });
  }

  /** The win music, once he is out of the maze, if it has not started yet. */
  private startMusic(): void {
    if (!this.audio) {
      this.playOutcomeSound();
    }
  }

  /** The steel door starts to drop (its door-slam animation, not the lift): it slides down, rattling. */
  protected onDoorAnimation(event: AnimationEvent): void {
    if (!event.animationName.endsWith('door-slam') || this.soundMuted || this.revealed()) {
      return;
    }
    const audio = this.soundEffects();
    if (audio) {
      playDoorSlide(audio.context, audio.out, DOOR_FALL);
    }
  }

  /** The door lands: the slam, made much louder, with a deep boom under it for its weight. */
  private playSlam(): void {
    const slam = new Audio(SLAM_SOUND);
    slam.volume = 1;
    const audio = this.soundEffects();
    if (audio) {
      const boost = audio.context.createGain();
      boost.gain.value = SLAM_GAIN;
      audio.context.createMediaElementSource(slam).connect(boost).connect(audio.out);
      playBoom(audio.context, audio.out);
    }
    this.slams.add(slam);
    slam.addEventListener('ended', () => this.slams.delete(slam));
    slam.play().catch(() => undefined);
  }

  /**
   * Web Audio for the sounds made here (his steps and breath, the door, the counting), made the first time it is
   * needed; undefined where the browser has none.
   */
  private soundEffects(): { context: AudioContext; out: AudioNode } | undefined {
    const Context = globalThis.AudioContext;
    if (!Context) {
      return undefined;
    }
    if (!this.audioContext || !this.master) {
      this.audioContext = new Context();
      // A limiter, so the boosted slam is as loud as it can be without crackling.
      const limiter = this.audioContext.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 2;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.2;
      this.master = this.audioContext.createGain();
      this.master.connect(limiter).connect(this.audioContext.destination);
    }
    this.audioContext.resume().catch(() => undefined);
    return { context: this.audioContext, out: this.master };
  }


  /**
   * A bolt of lightning has struck (each bolt's CSS animation starts or loops): thunder, unless
   * the sound is off or the last clap is still rolling (the bolts strike faster than it dies away).
   */
  protected onStrike(): void {
    if (this.soundMuted || (this.thunder && !this.thunder.paused && !this.thunder.ended)) {
      return;
    }
    this.thunder ??= new Audio(THUNDER_SOUND);
    this.thunder.volume = 0.5;
    this.thunder.currentTime = 0;
    this.thunder.play().catch(() => undefined);
  }

  /**
   * Skips the scene straight to the result: the scene jumps to its end (its endless loops, like a
   * flickering torch, carry on) and the text, the stats with their final numbers and the
   * buttons show at once.
   */
  protected skip(): void {
    if (this.revealed()) {
      return;
    }
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    const finals = this.stats().map((stat) => stat.value);
    this.effects.forEach((effect) => effect.stop());
    this.effects.clear();
    if (this.outcome() === 'WON') {
      this.preludeOver.set(true);
      this.startMusic();
      this.phase.set('cheer');
    }
    this.revealed.set(true);
    this.cardsShown.set(finals.length);
    this.counts.set(finals);
    // Once the scene skipped to is on the page (a win's escape scene only comes in now), jump its
    // animations to their end.
    afterNextRender(() => this.finishAnimations(), { injector: this.injector });
  }

  /**
   * Moves every animation in the scene a minute on: the ones that end are at their last frame, and
   * the endless loops are running, even those that only start late (like the eye's glare).
   */
  private finishAnimations(): void {
    for (const animation of this.host.nativeElement.getAnimations?.({ subtree: true }) ?? []) {
      animation.currentTime = SKIP_TO;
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

  /** Toggle the end-screen sound on or off, and remember it as the player's end screen choice. */
  protected toggleSound(): void {
    this.soundMuted = !this.soundMuted;
    this.settings.set('end', !this.soundMuted);
    if (this.soundMuted) {
      this.thunder?.pause();
      this.slams.forEach((slam) => slam.pause());
    }
    // Silences, or brings back, the door sounds made here.
    this.master?.gain.setValueAtTime(this.soundMuted ? 0 : 1, this.audioContext?.currentTime ?? 0);

    if (!this.audio) {
      // Not while he is still in the maze: the music starts as he comes out.
      if (!this.prelude()) {
        this.playOutcomeSound();
      }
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
   * CSS); a loss is the maze death scene, which runs on its own CSS. The panel appears once he stops
   * (win) or once the maze scene is over (loss), and the stats count up one after the other.
   * With reduced motion the scene starts at its end and everything shows at once with its final
   * number.
   */
  private playScene(): void {
    const won = this.outcome() === 'WON';
    // Only a win has the castle scene and its phases.
    const timeline = won ? HERO_TIMELINE : [];
    const finals = this.stats().map((stat) => stat.value);
    if (this.reducedMotion()) {
      if (won) {
        this.phase.set('cheer');
      }
      this.revealed.set(true);
      this.cardsShown.set(finals.length);
      this.counts.set(finals);
      return;
    }

    // The escape scene, and its timeline, start once the maze opening is over.
    const start = won ? WIN_PRELUDE : 0;
    if (won) {
      this.later(() => {
        this.preludeOver.set(true);
        this.startMusic();
      }, WIN_PRELUDE);
    }
    for (const [phase, at] of timeline) {
      if (at > 0) {
        this.later(() => {
          this.phase.set(phase);
          this.phaseSound(phase);
        }, start + at);
      }
    }
    const revealAt = won ? start + STOP_AT : MAZE_DEATH_ENDS_AT;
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
        const before = this.counts()[card];
        const now = Math.round(finals[card] * progress);
        this.counts.update((counts) => counts.map((count, i) => (i === card ? now : count)));
        if (now !== before) {
          this.countSound(progress, won);
        }
        if (step < steps) {
          this.later(() => tick(step + 1), COUNT_STEP);
        } else {
          this.countDoneSound(won);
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
    if (this.outcome() !== 'WON') {
      return;
    }
    this.audio = new Audio(WIN_MUSIC);
    // It goes round and round for as long as the screen is up.
    this.audio.loop = true;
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

/**
 * The steel door sliding down, made from noise: a scraping, rattling grind that speeds up and rises
 * in pitch as the door falls faster, loudest just before it lands (the slam takes over then).
 */
function playDoorSlide(context: AudioContext, out: AudioNode, seconds: number): void {
  const start = context.currentTime;
  const end = start + seconds;

  const noise = noiseSource(context, seconds);

  // Metal on stone: a band of the noise, rising as it speeds up.
  const grind = context.createBiquadFilter();
  grind.type = 'bandpass';
  grind.Q.value = 2.5;
  grind.frequency.setValueAtTime(450, start);
  grind.frequency.exponentialRampToValueAtTime(1600, end);

  // The rattle: the grind chopped up faster and faster as it catches in its runners.
  const rattle = context.createGain();
  rattle.gain.value = 0.55;
  const shaker = context.createOscillator();
  shaker.type = 'square';
  shaker.frequency.setValueAtTime(16, start);
  shaker.frequency.linearRampToValueAtTime(42, end);
  const depth = context.createGain();
  depth.gain.value = 0.45;
  shaker.connect(depth).connect(rattle.gain);

  const level = context.createGain();
  level.gain.setValueAtTime(0.05, start);
  level.gain.exponentialRampToValueAtTime(1.4, end - 0.03);
  level.gain.linearRampToValueAtTime(0, end);

  noise.connect(grind).connect(rattle).connect(level).connect(out);
  noise.start(start);
  shaker.start(start);
  noise.stop(end);
  shaker.stop(end);
}

/** A deep boom under the slam, so it lands with the weight of a falling steel door. */
function playBoom(context: AudioContext, out: AudioNode): void {
  const start = context.currentTime;
  const thud = context.createOscillator();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(75, start);
  thud.frequency.exponentialRampToValueAtTime(30, start + 0.7);
  const level = context.createGain();
  level.gain.setValueAtTime(1.6, start);
  level.gain.exponentialRampToValueAtTime(0.001, start + 0.8);
  thud.connect(level).connect(out);
  thud.start(start);
  thud.stop(start + 0.8);
}

/** White noise, the raw stuff of the door's scrape, lasting the given seconds. */
function noiseSource(context: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  return source;
}

/**
 * A piece of a recording (a footstep, his breath), played at the given time: brought up to the
 * given loudness, with the rumble under it filtered out and a fade at its end (quick unless
 * given) so it does not click.
 */
function playCut(
  context: AudioContext, out: AudioNode, recording: AudioBuffer, at: number, from: number, length: number, gain: number,
  fadeOut = 0.08,
): AudioScheduledSourceNode {
  const piece = context.createBufferSource();
  piece.buffer = recording;
  const clean = context.createBiquadFilter();
  clean.type = 'highpass';
  clean.frequency.value = 60;
  const level = context.createGain();
  const fade = Math.min(fadeOut, length / 3);
  level.gain.setValueAtTime(gain, at);
  level.gain.setValueAtTime(gain, at + length - fade);
  level.gain.linearRampToValueAtTime(0, at + length);
  piece.connect(clean).connect(level).connect(out);
  piece.start(at, from, length);
  return piece;
}

/** One tick of a counting number: a short, quick-dying note, rising in pitch as the count speeds up. */
function playTick(context: AudioContext, out: AudioNode, progress: number, won: boolean): AudioScheduledSourceNode[] {
  const at = context.currentTime;
  const note = context.createOscillator();
  note.type = won ? 'sine' : 'triangle';
  const pitch = won ? 1500 + 900 * progress : 380 + 260 * progress;
  note.frequency.setValueAtTime(pitch, at);
  const level = context.createGain();
  const length = won ? 0.06 : 0.07;
  level.gain.setValueAtTime(0.0001, at);
  level.gain.exponentialRampToValueAtTime(won ? 0.18 : 0.3, at + 0.003);
  level.gain.exponentialRampToValueAtTime(0.0001, at + length);
  note.connect(level).connect(out);
  note.start(at);
  note.stop(at + length + 0.01);
  return [note];
}

/** The number is reached: a chime that rings out (a win) or a low, dark bell (a loss). */
function playChime(context: AudioContext, out: AudioNode, won: boolean): AudioScheduledSourceNode[] {
  return won
    ? playBell(context, out, context.currentTime, 1046.5, 0.9, 1)
    : playBell(context, out, context.currentTime, 196, 1.2, 1.6);
}

/** A bell: its pitch, a fifth above and two octaves above, each dying away, the high ones sooner. */
function playBell(
  context: AudioContext, out: AudioNode, at: number, pitch: number, length: number, loudness: number,
): AudioScheduledSourceNode[] {
  return [
    [1, 0.22],
    [1.5, 0.1],
    [4, 0.05],
  ].map(([ratio, level]) => {
    const note = context.createOscillator();
    note.frequency.value = pitch * ratio;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level * loudness, at + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length / ratio ** 0.5);
    note.connect(gain).connect(out);
    note.start(at);
    note.stop(at + length);
    return note;
  });
}


/**
 * The maze's echo: what goes in comes out as it is, then off the stone walls round him, a quick
 * bounce off the near wall and a dark tail dying away down the corridors. Returns where to send it.
 */
function mazeEcho(context: AudioContext, out: AudioNode): AudioNode {
  const input = context.createGain();
  input.connect(out);

  // The tail: the sound smeared by the walls, a second and a bit of it, darker as it dies.
  const seconds = 1.4;
  const impulse = context.createBuffer(2, Math.ceil(context.sampleRate * seconds), context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      const t = i / context.sampleRate;
      samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.2);
    }
  }
  const walls = context.createConvolver();
  walls.buffer = impulse;
  const dark = context.createBiquadFilter();
  dark.type = 'lowpass';
  dark.frequency.value = 2200;
  const tail = context.createGain();
  tail.gain.value = 0.35;
  input.connect(walls).connect(dark).connect(tail).connect(out);

  // The bounce off the near wall, coming back fainter each time.
  const bounce = context.createDelay(1);
  bounce.delayTime.value = 0.13;
  const fainter = context.createGain();
  fainter.gain.value = 0.32;
  const muffled = context.createBiquadFilter();
  muffled.type = 'lowpass';
  muffled.frequency.value = 1800;
  input.connect(bounce);
  bounce.connect(muffled).connect(fainter);
  fainter.connect(bounce);
  fainter.connect(out);
  return input;
}
