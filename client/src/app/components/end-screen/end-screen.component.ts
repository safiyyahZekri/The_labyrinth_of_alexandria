import {
  afterNextRender, Component, computed, ElementRef, inject, Injector, input, OnDestroy, OnInit, output, signal, viewChild,
} from '@angular/core';
import { MazeLayout } from '../../models/maze';
import { LifeLossCause, Position } from '../../models/position';
import { PlayerNameService } from '../../services/player-name.service';
import { SoundSettingsService } from '../../services/sound-settings.service';
import { RUN_STEP_MILLIS } from '../intro/basement-run';
import { deadlineFrame, DEADLINE_AT, drawDorm, ROOM_HEIGHT, ROOM_WIDTH } from '../intro/dorm-scene';
import { DEFAULT_HERO_NAME } from '../intro/intro.component';
import { MazeBoardComponent } from '../maze-board/maze-board.component';
import { drawOffice, officeFrame, STAMP_AT } from './office-scene';
import { submissionTime } from './story-clock';

/** How the game ended. */
export type EndOutcome = 'WON' | 'LOST';

/**
 * The music of each ending, from public/sounds/: on a win it starts as the stamp lands, on a loss
 * as the clock reaches midnight.
 */
const MUSIC: Readonly<Record<EndOutcome, string>> = {
  WON: 'sounds/end-of-an-era.ogg',
  LOST: 'sounds/sad-ending-piano.ogg',
};

/**
 * The player's recording of running, from public/sounds/. Single steps are cut out of it, one for
 * each cell he runs in the replay, a different one each time: where each starts in the recording.
 */
const RUN_SOUND = 'sounds/running.mp3';
const RUN_STEP_STARTS = [
  0.21, 0.49, 0.79, 1.08, 1.37, 1.66, 1.94, 2.25, 2.53, 2.78, 3.1, 3.37, 3.68, 3.97, 4.26, 4.54, 4.83, 5.1, 5.4, 5.71,
];
/** How long a step lasts, and how loud. */
const STEP_LENGTH = 0.12;
const STEP_GAIN = 1.5;

/** The player's death sound, from public/sounds/: its boom as he dies in the replay of a loss. */
const DEATH_SOUND = 'sounds/maze-death.mp3';
const DEATH_LENGTH = 4;
const DEATH_GAIN = 0.8;

/** The chat's pop, as in the intro, for each message on the phone. */
const MESSAGE_SOUND = 'sounds/message.wav';
const MESSAGE_LENGTH = 0.9;
const MESSAGE_GAIN = 0.8;

/** The two scenes of each ending: his last run in the maze, then the office (a win) or the desk (a loss). */
export type EndScene = 'maze' | 'office' | 'deadline';

/** How the replay of his last run ends: standing at the door, fallen into a well, or caught by a ghost. */
export type EndDeath = 'none' | 'fell' | 'caught';

/** How long each cell of the replay takes: the intro's sprint. */
export const STEP_MILLIS = RUN_STEP_MILLIS;
/** A ghost chasing him two cells behind takes two more steps to catch him once he stops. */
export const CATCH_STEPS = 2;
/** A win: how long he stands in the exit's glow, and the flash of light the office comes in out of. */
export const DOOR_HOLD_MILLIS = 700;
export const FLASH_MILLIS = 500;
/** A loss: how long his death lasts before the scene fades to the desk. */
export const DEATH_MILLIS = 2_000;
/** After the stamp lands (a win) or the deadline passes (a loss): the first message, and the next ones. */
export const FIRST_MESSAGE_AFTER = 900;
export const MESSAGE_GAP = 1_200;
/** After the last message: the title, cards and buttons. */
export const REVEAL_AFTER = 1_100;

/** One message on the phone after the ending; `mine` is the hero's own. */
export interface ChatToast {
  readonly from: string;
  readonly text: string;
  readonly mine?: boolean;
}

/** The group chat after the ending: the hero tells them he made it, or they find out he did not. */
export function toastsFor(outcome: EndOutcome, hero: string, elapsedMillis: number): readonly ChatToast[] {
  if (outcome === 'LOST') {
    return [
      { from: 'Jana', text: `${hero}?? 💀` },
      { from: 'Youssef', text: 'F' },
      { from: 'Adham', text: "there's always the resit 🫡" },
    ];
  }
  const { time, late } = submissionTime(elapsedMillis);
  return [
    { from: 'Saf', text: 'DID U MAKE IT??' },
    { from: hero, mine: true, text: late ? `SUBMITTED ✅ ${time} … the TA blinked 😅` : `SUBMITTED ✅ ${time}` },
    { from: 'Jana', text: 'LEGEND 🏆' },
  ];
}

/** When each part of an ending happens, in milliseconds after the end screen opens. */
export interface EndTimeline {
  /** When the office or the desk comes in (0 when there is no replay). */
  readonly sceneAt: number;
  /** When he reaches the door (a win) or dies (a loss) in the replay. */
  readonly endOfRunAt: number;
  /** When the stamp lands (a win) or the deadline passes (a loss). */
  readonly climaxAt: number;
  /** When each message comes in. */
  readonly messagesAt: readonly number[];
  /** When the title, cards and buttons come in. */
  readonly revealAt: number;
}

/**
 * The timeline of an ending: a replay of `steps` steps (-1 for no replay at all), then the office
 * (a win) or the desk (a loss), then the messages, then the result.
 */
export function endTimeline(outcome: EndOutcome, steps: number, cause: LifeLossCause, messages: number): EndTimeline {
  const runMillis = Math.max(0, steps) * STEP_MILLIS;
  let endOfRunAt = runMillis;
  let sceneAt = 0;
  if (steps >= 0) {
    if (outcome === 'WON') {
      sceneAt = runMillis + DOOR_HOLD_MILLIS + FLASH_MILLIS;
    } else {
      endOfRunAt = runMillis + (cause === 'ENEMY' ? CATCH_STEPS * STEP_MILLIS : 0);
      sceneAt = endOfRunAt + DEATH_MILLIS;
    }
  }
  const climaxAt = sceneAt + (outcome === 'WON' ? STAMP_AT : DEADLINE_AT);
  const messagesAt = Array.from({ length: messages }, (_, i) => climaxAt + FIRST_MESSAGE_AFTER + i * MESSAGE_GAP);
  const revealAt = (messagesAt.at(-1) ?? climaxAt) + REVEAL_AFTER;
  return { sceneAt, endOfRunAt, climaxAt, messagesAt, revealAt };
}

/**
 * One blood drip hanging from a letter of "Past Due".
 * Drawn in a 30-unit-wide SVG where 40 units = 1em, so the drip scales with the text.
 */
export interface Drip {
  /** Where the stream leaves the letter, from the letter's left edge, in em. */
  x: number;
  /** How far below the baseline the letter's lowest stroke ends, in em. */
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

/** Drips for "Past Due" in New Rocker, by letter index: a (1), s (2), u (6), e (7). */
const LOST_DRIPS: Readonly<Record<number, Drip>> = {
  1: { x: 0.3, y: 0.026, length: 32, path: 'M15 0 C15 7 20 10 19 16 S14 24 15 28', duration: 3.4, delay: 0.4 },
  2: { x: 0.2, y: 0.029, length: 42, path: 'M15 0 C15 8 10 12 11 19 S19 29 18 38', duration: 4.5, delay: 2 },
  6: { x: 0.42, y: 0.026, length: 54, path: 'M15 0 C15 10 9 14 10 22 S20 32 19 40 S14 48 15 50', duration: 4.2, delay: 1.5 },
  7: { x: 0.26, y: 0.026, length: 26, path: 'M15 0 C15 6 18 9 17 14 S13 19 14 22', duration: 3.1, delay: 1 },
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

/** Milliseconds after the cards come in before the first one starts counting. */
export const COUNT_LEAD = 600;
/** Milliseconds one stat takes to count from 0 to its number. */
export const COUNT_DURATION = 1800;
/** Milliseconds between one card finishing and the next one starting. */
export const COUNT_GAP = 300;
/** Milliseconds between two steps of the count. */
const COUNT_STEP = 30;
/** The fewest seconds between two ticks of a counting number, so a fast count does not buzz. */
const TICK_GAP = 0.045;

/** How often the pixel-art scenes are redrawn: a low frame rate, as pixel art moves. */
const ART_FRAME_MILLIS = 1000 / 15;
/** Where Skip (and reduced motion) put the pixel-art scenes: well past their end. */
const SCENE_END = 60_000;

/** Keys that skip the scene straight to the result (as long as no button has the focus). */
const SKIP_KEYS: ReadonlySet<string> = new Set([' ', 'Enter', 'Escape']);

/**
 * The end of a game, in the story of the late submission (see the intro). The hero is the player,
 * by the name they gave.
 *
 * - A win: the game's own board replays his last cells, in the dark with his torch, the camera on
 *   him, to the running recording, into the green door. Light, and the Submission Office (pixel
 *   art, office-scene.ts): his project slides into the tray and is stamped RECEIVED with the time he
 *   made it, the time the intro left him at the door (23:43) plus the time he played
 *   (story-clock.ts); the music starts. The group chat buzzes, and "Submitted!" comes in.
 * - A loss: the board replays his last cells into what took his last life: a well he falls into,
 *   or a ghost that chases him and catches him; the death sound. Then the desk from the intro, no
 *   one at it: the clock runs out to 00:00 and the project goes past due. The chat finds out, and
 *   "Past Due" comes in, dripping blood.
 *
 * Then the stats count up, one card after the other, with Restart (Try again) and Quit. Skip, Space,
 * Enter or Escape jumps to the result; the sound button mutes everything here and remembers it as
 * the player's end screen sound choice. With reduced motion the result shows at once.
 */
@Component({
  host: { '(document:keydown)': 'onKeyDown($event)' },
  imports: [MazeBoardComponent],
  selector: 'app-end-screen',
  styleUrl: './end-screen.component.css',
  templateUrl: './end-screen.component.html',
})
export class EndScreenComponent implements OnInit, OnDestroy {
  readonly outcome = input.required<EndOutcome>();
  /** Turns played; shown on the result. */
  readonly turns = input(0);
  /** Gems picked up; shown on the result. */
  readonly gems = input(0);
  /** Lives lost during the game; shown on the result. */
  readonly timesDied = input(0);
  /** Time spent playing, in milliseconds (the game's elapsedMillis); the story's clock runs on it. */
  readonly timeMillis = input(0);
  /** What took his last life; the replay of a loss shows him dying that way. */
  readonly deathCause = input<LifeLossCause>('ENEMY');
  /** The maze he played, for the replay; without it the ending starts at the office or the desk. */
  readonly layout = input<MazeLayout | null>(null);
  /** His last cells in the maze, oldest first (the game page's hero trail). */
  readonly trail = input<readonly Position[]>([]);
  readonly restart = output<void>();
  readonly quit = output<void>();

  protected readonly message = computed(() => (this.outcome() === 'WON' ? 'Submitted!' : 'Past Due'));
  protected readonly restartLabel = computed(() => (this.outcome() === 'WON' ? 'Restart' : 'Try again'));

  /** The result's cards, in the order they count up. */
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

  /** The hero: the player, by the name they gave. */
  private readonly heroName = inject(PlayerNameService).name() || DEFAULT_HERO_NAME;
  protected readonly toasts = computed(() => toastsFor(this.outcome(), this.heroName, this.timeMillis()));

  /** The cells the replay runs through; empty when there is nothing to replay. */
  protected readonly replay = computed(() => (this.layout() ? this.trail() : []));
  private readonly timeline = computed(() =>
    endTimeline(this.outcome(), this.replay().length - 1, this.deathCause(), this.toasts().length),
  );

  /** Which scene is on. */
  protected readonly scene = signal<EndScene>('maze');
  /** How many steps of the replay have played. */
  protected readonly tick = signal(0);
  protected readonly death = signal<EndDeath>('none');
  /** The light (a win) or the dark (a loss) the replay ends in. */
  protected readonly fading = signal(false);
  protected readonly toastsShown = signal(0);

  /** Where he is in the replay. */
  protected readonly replayHero = computed(() => {
    const cells = this.replay();
    return cells[Math.min(this.tick(), cells.length - 1)];
  });
  /** True while he runs, until he stops on his last cell. */
  protected readonly running = computed(() => this.scene() === 'maze' && this.tick() < this.replay().length - 1);

  /**
   * The ghost that catches him, on a loss to an enemy: it comes from a cell next to where the
   * replay starts and follows his way two cells behind, catching him where he stops.
   */
  private readonly ghostPath = computed<readonly Position[]>(() => {
    const cells = this.replay();
    const layout = this.layout();
    if (this.outcome() !== 'LOST' || this.deathCause() !== 'ENEMY' || !layout || cells.length === 0) {
      return [];
    }
    const [first, second] = cells;
    const around = [
      { x: first.x - 1, y: first.y },
      { x: first.x + 1, y: first.y },
      { x: first.x, y: first.y - 1 },
      { x: first.x, y: first.y + 1 },
    ].find(
      (p) =>
        layout.cells[p.y]?.[p.x] !== undefined &&
        layout.cells[p.y][p.x] !== 'WALL' &&
        !(second && p.x === second.x && p.y === second.y),
    );
    return [around ?? first, ...cells];
  });
  protected readonly ghosts = computed<readonly Position[]>(() => {
    const path = this.ghostPath();
    return path.length ? [path[Math.min(Math.max(0, this.tick() - 1), path.length - 1)]] : [];
  });

  /** What the pixel-art scene shows, for screen readers. */
  protected readonly sceneText = computed(() => {
    if (this.outcome() === 'WON') {
      const { time } = submissionTime(this.timeMillis());
      return `The Submission Office. Your project is stamped RECEIVED at ${time}.`;
    }
    return 'Back at the desk, the clock turns 00:00. The project is past due.';
  });

  /** How many cards have appeared so far. */
  protected readonly cardsShown = signal(0);
  /** The number each card shows right now, while it counts up. */
  protected readonly counts = signal<number[]>([0, 0, 0, 0]);
  /** Whether the title, cards and buttons are showing. */
  protected readonly revealed = signal(false);

  private readonly art = viewChild<ElementRef<HTMLCanvasElement>>('art');
  protected readonly artWidth = ROOM_WIDTH;
  protected readonly artHeight = ROOM_HEIGHT;

  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly injector = inject(Injector);
  private readonly settings = inject(SoundSettingsService);
  /** When the office or the desk came in, on the page's clock; null to show it at its end. */
  private sceneStartedAt: number | null = null;
  private frameRequest: number | null = null;
  private drawing = false;

  /**
   * Muted when the player turned end screen sounds off (the start screen's settings); the mute
   * button changes that choice. It silences everything here: music, scene sounds and counting.
   */
  protected soundMuted = !this.settings.end();
  private audio?: HTMLAudioElement;
  /** Web Audio, for the sounds made or cut here; all through one master volume (for mute) and a limiter. */
  private audioContext?: AudioContext;
  private master?: GainNode;
  /** The recordings the ending plays, loading as the screen opens, ready when they are needed. */
  private running$?: Promise<AudioBuffer | undefined>;
  private death$?: Promise<AudioBuffer | undefined>;
  private message$?: Promise<AudioBuffer | undefined>;
  /** His steps ring off the maze's stone walls. */
  private echo?: AudioNode;
  /** When the last counting tick played, on the Web Audio clock. */
  private lastTick = -Infinity;
  /** Sounds made here that are still to play or playing, so Skip can stop them. */
  private readonly effects = new Set<AudioScheduledSourceNode>();

  /** The drip hanging from the letter at this index, if any; only a loss drips blood. */
  protected dripAt(index: number): Drip | undefined {
    return this.outcome() === 'LOST' ? LOST_DRIPS[index] : undefined;
  }

  ngOnInit(): void {
    if (this.reducedMotion()) {
      this.showEnd();
      this.playOutcomeSound();
      return;
    }
    this.running$ = this.loadRecording(RUN_SOUND);
    this.message$ = this.loadRecording(MESSAGE_SOUND);
    if (this.outcome() === 'LOST') {
      this.death$ = this.loadRecording(DEATH_SOUND);
    }
    this.playScene();
  }

  ngOnDestroy(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.stopDrawing();
    this.stopWaitingForGesture();
    this.audio?.pause();
    this.audio = undefined;
    this.audioContext?.close().catch(() => undefined);
    this.audioContext = undefined;
    this.master = undefined;
  }

  /**
   * Plays the ending: the replay, a step at a time; its end (the door, or his death); the office or
   * the desk; the messages; then the result, and the stats count up one after the other.
   */
  private playScene(): void {
    const won = this.outcome() === 'WON';
    const t = this.timeline();
    const steps = this.replay().length - 1;
    if (steps < 0) {
      this.startArt(won ? 'office' : 'deadline');
    } else {
      // A step every STEP_MILLIS; on a loss to an enemy, two more while the ghost catches up.
      const ticks = steps + (this.ghostPath().length ? CATCH_STEPS : 0);
      for (let k = 1; k <= ticks; k++) {
        this.later(() => {
          this.tick.set(k);
          if (k <= steps) {
            this.stepSound(k);
          }
        }, k * STEP_MILLIS);
      }
      if (!won) {
        this.later(() => {
          this.death.set(this.deathCause() === 'WELL' ? 'fell' : 'caught');
          this.playRecording(this.death$, DEATH_LENGTH, DEATH_GAIN);
        }, t.endOfRunAt);
      }
      this.later(() => this.fading.set(true), won ? t.endOfRunAt + DOOR_HOLD_MILLIS : t.endOfRunAt + DEATH_MILLIS / 2);
      this.later(() => this.startArt(won ? 'office' : 'deadline'), t.sceneAt);
    }
    this.later(() => (won ? this.stampSound() : this.deadlineSound()), t.climaxAt);
    t.messagesAt.forEach((at, i) =>
      this.later(() => {
        this.toastsShown.set(i + 1);
        this.playRecording(this.message$, MESSAGE_LENGTH, MESSAGE_GAIN);
      }, at),
    );
    this.later(() => this.revealed.set(true), t.revealAt);
    this.countFrom(t.revealAt + COUNT_LEAD);
  }

  /** The stats count up from `at`, one card after the other. */
  private countFrom(at: number): void {
    const won = this.outcome() === 'WON';
    const finals = this.stats().map((stat) => stat.value);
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
    this.later(() => countCard(0), at);
  }

  /** Shows the ending's end at once: the last scene finished, every message, the result with its final numbers. */
  private showEnd(): void {
    const finals = this.stats().map((stat) => stat.value);
    this.startArt(this.outcome() === 'WON' ? 'office' : 'deadline', true);
    this.toastsShown.set(this.toasts().length);
    this.revealed.set(true);
    this.cardsShown.set(finals.length);
    this.counts.set(finals);
  }

  /**
   * Skips the ending straight to the result: the last scene at its end, every message, the text,
   * the stats with their final numbers and the buttons.
   */
  protected skip(): void {
    if (this.revealed()) {
      return;
    }
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.effects.forEach((effect) => effect.stop());
    this.effects.clear();
    this.showEnd();
    this.startMusic();
  }

  // ---------- The pixel-art scenes ----------

  /** Brings in the office or the desk and draws it while it is on; `atEnd` shows it finished. */
  private startArt(scene: 'office' | 'deadline', atEnd = false): void {
    this.scene.set(scene);
    this.sceneStartedAt = atEnd ? null : now();
    if (!this.drawing) {
      this.drawing = true;
      afterNextRender(() => this.draw(), { injector: this.injector });
    }
  }

  /** Draws the scene on its canvas at a low frame rate. Where there is no canvas (as in tests), its text alone tells it. */
  private draw(): void {
    if (typeof requestAnimationFrame === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = ROOM_WIDTH;
    shadeCanvas.height = ROOM_HEIGHT;
    const shade = shadeCanvas.getContext('2d');
    let last = -Infinity;
    const frame = (time: number) => {
      const ctx = this.art()?.nativeElement.getContext('2d');
      if (!ctx || !shade) {
        this.frameRequest = null;
        return;
      }
      if (time - last >= ART_FRAME_MILLIS) {
        last = time;
        const millis = this.sceneStartedAt === null ? SCENE_END : now() - this.sceneStartedAt;
        if (this.scene() === 'office') {
          drawOffice(ctx, shade, officeFrame(millis, now(), submissionTime(this.timeMillis()).time));
        } else {
          drawDorm(ctx, shade, deadlineFrame(millis, now()));
        }
      }
      this.frameRequest = requestAnimationFrame(frame);
    };
    this.frameRequest = requestAnimationFrame(frame);
  }

  private stopDrawing(): void {
    if (this.frameRequest !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.frameRequest);
    }
    this.frameRequest = null;
  }

  // ---------- Sound ----------

  /** One of his steps in the replay, cut from the running recording, off the maze's walls. */
  private stepSound(step: number): void {
    const audio = this.soundEffects();
    if (!audio || this.soundMuted || !this.running$) {
      return;
    }
    this.echo ??= mazeEcho(audio.context, audio.out);
    const echo = this.echo;
    const at = audio.context.currentTime;
    void this.running$.then((recording) => {
      // Only if it is still his step (a recording slow to load skips the steps it missed).
      if (recording && audio.context.currentTime - at < STEP_LENGTH) {
        const from = RUN_STEP_STARTS[step % RUN_STEP_STARTS.length];
        this.keep([playCut(audio.context, echo, recording, audio.context.currentTime, from, STEP_LENGTH, STEP_GAIN)]);
      }
    });
  }

  /** Plays the start of a recording now, joining in late if it was slow to load. */
  private playRecording(recording: Promise<AudioBuffer | undefined> | undefined, length: number, gain: number): void {
    const audio = this.soundEffects();
    if (!audio || this.soundMuted || !recording) {
      return;
    }
    const at = audio.context.currentTime;
    void recording.then((buffer) => {
      const late = audio.context.currentTime - at;
      if (buffer && !this.revealed() && late < length / 2) {
        this.keep([playCut(audio.context, audio.out, buffer, audio.context.currentTime, late, length - late, gain)]);
      }
    });
  }

  /** The stamp lands: a thump, and the win music starts. */
  private stampSound(): void {
    const audio = this.soundEffects();
    if (audio && !this.soundMuted) {
      playBoom(audio.context, audio.out);
    }
    this.startMusic();
  }

  /** The deadline passes: a low, dark bell, and the sad piano starts. */
  private deadlineSound(): void {
    const audio = this.soundEffects();
    if (audio && !this.soundMuted) {
      this.keep(playChime(audio.context, audio.out, false));
    }
    this.startMusic();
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

  /** The music of the ending, if it has not started yet. */
  private startMusic(): void {
    if (!this.audio) {
      this.playOutcomeSound();
    }
  }

  /** Web Audio for the sounds made here, made the first time it is needed; undefined where the browser has none. */
  private soundEffects(): { context: AudioContext; out: AudioNode } | undefined {
    const Context = globalThis.AudioContext;
    if (!Context) {
      return undefined;
    }
    if (!this.audioContext || !this.master) {
      this.audioContext = new Context();
      // A limiter, so the loud moments (the stamp, his death) stay clean.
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
    // Silences, or brings back, the sounds made here.
    this.master?.gain.setValueAtTime(this.soundMuted ? 0 : 1, this.audioContext?.currentTime ?? 0);

    if (!this.audio) {
      // Not before the stamp lands or midnight comes: the music starts with them.
      if (this.revealed()) {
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
    this.audio = new Audio(MUSIC[this.outcome()]);
    // It goes round and round for as long as the screen is up.
    this.audio.loop = true;
    this.audio.volume = 1;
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

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}

/** A deep thump: the office's stamp landing on the project. */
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

/**
 * A piece of a recording (a footstep, his death, a message pop), played at the given time: brought up to the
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
