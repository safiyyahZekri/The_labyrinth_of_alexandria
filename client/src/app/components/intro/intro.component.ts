import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { GameSoundsService } from '../../services/game-sounds.service';
import { IntroService } from '../../services/intro.service';
import { PlayerNameService } from '../../services/player-name.service';
import { MazeBoardComponent } from '../maze-board/maze-board.component';
import { RUN_LAYOUT, RUN_MILLIS, RUN_PATH, RUN_STEP_MILLIS } from './basement-run';
import { CLICK_AT, dormFrame, drawDorm, POPUP_LINES, ROOM_HEIGHT, ROOM_WIDTH } from './dorm-scene';

/** The three places of the intro. */
export type IntroScene = 'dorm' | 'chat' | 'stairs';

/** Which of the game's own pictures a chat message carries, so the player learns what it means. */
export type ChatIcon = 'ghost' | 'gem' | 'well' | 'loophole' | 'exit' | 'hearts';

/** The hero's name when the player has not given one (the start screen asks for it first). */
export const DEFAULT_HERO_NAME = 'Mansour';

/** The rest of the project group, in the chat. */
export const GROUP = ['Adham', 'Saf', 'Jana', 'Youssef'] as const;

/** One message of the group chat; `mine` marks the hero's own (shown on the right). */
export interface ChatMessage {
  readonly from: string;
  readonly text: string;
  readonly icon?: ChatIcon;
  readonly mine?: boolean;
}

/**
 * One moment of the story: where it happens, the caption, and how long it lasts. A caption with a
 * speaker is what that person says; without one it is the narrator's.
 */
export interface IntroBeat {
  readonly scene: IntroScene;
  readonly caption: string;
  readonly millis: number;
  readonly speaker?: string;
}

/**
 * The group chat, the hero being the player. Each message about the basement shows the game's real
 * picture of the thing it explains: no new art, the story gives the existing tiles and sprites
 * their meaning.
 */
export function chatFor(hero: string): readonly ChatMessage[] {
  return [
    { from: 'Adham', text: `${hero} the upload is CLOSED?? you have to hand it in at the basement office 💀` },
    { from: 'Saf', text: "ok here's THE BASEMENT GUIDE 👇" },
    { from: 'Jana', icon: 'ghost', text: "ghosts = students who missed last year's deadline. don't get caught" },
    { from: 'Youssef', icon: 'gem', text: 'glowing gems = coffee ☕ each one is +1 try (5 max)' },
    { from: 'Saf', icon: 'well', text: 'pits = merge conflicts. fall in → back to the stairs' },
    { from: 'Adham', icon: 'loophole', text: 'blue swirls = stack overflow shortcuts. they teleport you' },
    { from: 'Jana', icon: 'exit', text: 'green glowing door = the office. hand it in there' },
    { from: 'Youssef', icon: 'hearts', text: "you've got 3 tries. GO" },
    { from: hero, mine: true, text: 'OK PRAY I MAKE IT BEFORE 23:59 🥺' },
  ];
}

/** How long each chat message stays the newest one: long enough to read it and its picture. */
const MESSAGE_MILLIS = 3_600;

/**
 * The whole intro, beat by beat (about 52 seconds), the hero being the player. The chat scene has
 * one beat per message; the component shows as many messages as chat beats have started. The first
 * basement beat lasts the run to the door, and a moment more.
 */
export function beatsFor(hero: string): readonly IntroBeat[] {
  return [
    { scene: 'dorm', caption: '23:41. The Programming II project is due at 23:59.', millis: 3_400 },
    { scene: 'dorm', speaker: hero, caption: 'Eighteen minutes to spare. Submit, and sleep…', millis: 3_000 },
    { scene: 'dorm', speaker: hero, caption: 'WHAT?! Hand it in… in the BASEMENT?!', millis: 4_200 },
    ...chatFor(hero).map((): IntroBeat => ({ scene: 'chat', caption: 'The group chat explodes…', millis: MESSAGE_MILLIS })),
    { scene: 'stairs', caption: '23:43. Down in the basement.', millis: RUN_MILLIS + 500 },
    { scene: 'stairs', caption: 'The compass points to the office.', millis: 2_600 },
    { scene: 'stairs', speaker: hero, caption: 'Sixteen minutes. Here goes.', millis: 2_400 },
  ];
}

/** How often the pixel-art room is redrawn: a low frame rate, as pixel art moves. */
const ROOM_FRAME_MILLIS = 1000 / 15;

/** Where the click in the click recording starts, in seconds: it lands as the button goes down. */
const CLICK_SOUND_FROM = 0.4;

/** Where the running recording's first step starts, in seconds (as the end screen cuts it). */
const RUN_SOUND_FROM = 0.21;

/**
 * The story before the first game: the player is late with the Programming II project and has to
 * hand it in at the office at the bottom of the basement, the maze. It plays by itself, scene after
 * scene, to the dungeon's ambience:
 *
 * 1. Their own view of their desk at night, the course site on the laptop: they press Submit on the
 *    project, and a popup sends them to the basement (pixel art on a canvas, dorm-scene.ts).
 * 2. The group chat explains what the game's pictures mean in the story (ghosts, coffee, pits,
 *    shortcuts, the office), a pop for every message.
 * 3. They run through a small dark maze to the green door, on the game's own board (close-up
 *    camera, fog, torchlight), to Youssef's running recording.
 *
 * Skip (or Escape) ends it at any time. Either way it is remembered as seen (IntroService) and the
 * player goes on to the maze browser, where they pick their way down. The hero is the player: their
 * name from the start screen (PlayerNameService).
 *
 * Only the start screen opens it (before the first game, or from Settings), so the game's clock,
 * which starts when a game is created, never runs during it.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-intro',
  styleUrl: './intro.component.css',
  templateUrl: './intro.component.html',
  imports: [MazeBoardComponent],
  host: {
    '(document:keydown.escape)': 'skip()',
  },
})
export class IntroComponent {
  private readonly router = inject(Router);
  private readonly intro = inject(IntroService);
  private readonly sounds = inject(GameSoundsService);

  /** The hero: the player, by the name they gave. */
  protected readonly heroName = inject(PlayerNameService).name() || DEFAULT_HERO_NAME;
  private readonly beats = beatsFor(this.heroName);
  protected readonly chat = chatFor(this.heroName);
  protected readonly group = GROUP.join(', ');

  protected readonly roomWidth = ROOM_WIDTH;
  protected readonly roomHeight = ROOM_HEIGHT;
  protected readonly popupText = POPUP_LINES.join(' ');
  protected readonly runLayout = RUN_LAYOUT;

  /** Index of the current beat. */
  protected readonly beat = signal(0);
  protected readonly scene = computed(() => this.beats[this.beat()].scene);
  protected readonly caption = computed(() => this.beats[this.beat()].caption);
  protected readonly speaker = computed(() => this.beats[this.beat()].speaker);

  /** How far into its scene the story is (0 = the scene's first beat). */
  protected readonly step = computed(() => {
    const now = this.beat();
    return now - this.beats.findIndex((b) => b.scene === this.beats[now].scene);
  });

  /** The chat messages sent so far: one more with every chat beat. */
  protected readonly messages = computed(() => (this.scene() === 'chat' ? this.chat.slice(0, this.step() + 1) : []));

  /** How far along his way through the basement the hero is (an index into RUN_PATH). */
  protected readonly runStep = signal(0);
  protected readonly runHero = computed(() => RUN_PATH[this.runStep()]);
  /** True while he runs; false before, and once he stands at the door. */
  protected readonly running = computed(() => this.scene() === 'stairs' && this.runStep() < RUN_PATH.length - 1);

  private readonly room = viewChild<ElementRef<HTMLCanvasElement>>('room');

  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Sounds and steps of the run still to come within a beat. */
  private readonly cues = new Set<ReturnType<typeof setTimeout>>();
  private frameRequest: number | null = null;
  private beatStartedAt = now();
  private done = false;

  constructor() {
    this.sounds.playAmbience();
    this.schedule();
    afterNextRender(() => this.drawRoom());
    inject(DestroyRef).onDestroy(() => {
      this.clear();
      this.sounds.stop('running');
      this.sounds.stopAmbience();
    });
  }

  /** Ends the intro now and goes on to the maze browser. */
  protected skip(): void {
    this.finish();
  }

  /** Moves to the next beat when the current one has lasted its time, or ends after the last. */
  private schedule(): void {
    this.timer = setTimeout(() => {
      if (this.beat() + 1 < this.beats.length) {
        this.beat.update((b) => b + 1);
        this.beatStartedAt = now();
        this.onBeatStart();
        this.schedule();
      } else {
        this.finish();
      }
    }, this.beats[this.beat()].millis);
  }

  /**
   * What starts with a beat: the click as the cursor presses Submit; a pop for a chat message; the
   * run, as the basement comes in.
   */
  private onBeatStart(): void {
    if (this.scene() === 'dorm' && this.step() === 1) {
      this.cue(CLICK_AT, () => this.sounds.play('click', CLICK_SOUND_FROM));
    } else if (this.scene() === 'chat') {
      this.sounds.play('message');
    } else if (this.scene() === 'stairs' && this.step() === 0) {
      this.run();
    }
  }

  /** The hero runs to the door, a cell a step, the running recording under him until he gets there. */
  private run(): void {
    this.sounds.play('running', RUN_SOUND_FROM);
    for (let n = 1; n < RUN_PATH.length; n++) {
      this.cue(n * RUN_STEP_MILLIS, () => {
        this.runStep.set(n);
        if (n === RUN_PATH.length - 1) {
          this.sounds.stop('running');
        }
      });
    }
  }

  /** Does something `millis` from now, unless the intro ends first. */
  private cue(millis: number, action: () => void): void {
    const id = setTimeout(() => {
      this.cues.delete(id);
      action();
    }, millis);
    this.cues.add(id);
  }

  /**
   * Draws the pixel-art room on its canvas while the dorm scene lasts, at a low frame rate. Where
   * there is no canvas (as in tests), the page's text alone tells the scene.
   */
  private drawRoom(): void {
    if (typeof requestAnimationFrame === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const shadeCanvas = document.createElement('canvas');
    shadeCanvas.width = ROOM_WIDTH;
    shadeCanvas.height = ROOM_HEIGHT;
    const shade = shadeCanvas.getContext('2d');
    let last = -Infinity;
    const frame = (time: number) => {
      const ctx = this.room()?.nativeElement.getContext('2d');
      if (this.done || this.scene() !== 'dorm' || !ctx || !shade) {
        this.frameRequest = null;
        return;
      }
      if (time - last >= ROOM_FRAME_MILLIS) {
        last = time;
        drawDorm(ctx, shade, dormFrame(this.step(), now() - this.beatStartedAt, now()));
      }
      this.frameRequest = requestAnimationFrame(frame);
    };
    this.frameRequest = requestAnimationFrame(frame);
  }

  private finish(): void {
    if (this.done) {
      return;
    }
    this.done = true;
    this.clear();
    this.sounds.stop('running');
    this.sounds.stopAmbience();
    this.intro.markSeen();
    void this.router.navigate(['/mazes']);
  }

  private clear(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.cues.forEach((id) => clearTimeout(id));
    this.cues.clear();
    if (this.frameRequest !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.frameRequest);
      this.frameRequest = null;
    }
  }
}

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now();
}
