import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GameSound, GameSoundsService } from '../../services/game-sounds.service';
import { INTRO_KEY, IntroService } from '../../services/intro.service';
import { NAME_KEY, PlayerNameService } from '../../services/player-name.service';
import { RUN_PATH, RUN_STEP_MILLIS } from './basement-run';
import { CLICK_AT } from './dorm-scene';
import { beatsFor, chatFor, DEFAULT_HERO_NAME, GROUP, IntroComponent } from './intro.component';

describe('IntroComponent', () => {
  /** The player in these tests, by the name they gave on the start screen. */
  const PLAYER = 'Laila';
  const BEATS = beatsFor(PLAYER);
  const CHAT = chatFor(PLAYER);

  let fixture: ComponentFixture<IntroComponent>;
  let host: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;
  /** How long the story has run in this test, in milliseconds. */
  let elapsed: number;
  /** What the intro asked of the game's sounds, in order. */
  let sounds: { played: { sound: GameSound; from: number }[]; stopped: GameSound[]; ambience: ('on' | 'off')[] };

  function setUp(name: string): void {
    vi.useFakeTimers();
    elapsed = 0;
    sounds = { played: [], stopped: [], ambience: [] };
    // No canvas here (jsdom draws nothing): the room's picture is skipped, its text stays.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      imports: [IntroComponent],
      providers: [
        provideRouter([]),
        {
          provide: GameSoundsService,
          useValue: {
            play: (sound: GameSound, from = 0) => sounds.played.push({ sound, from }),
            stop: (sound: GameSound) => sounds.stopped.push(sound),
            playAmbience: () => sounds.ambience.push('on'),
            stopAmbience: () => sounds.ambience.push('off'),
          },
        },
      ],
    });
    TestBed.inject(PlayerNameService).set(name);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(IntroComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  }

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.removeItem(INTRO_KEY);
    localStorage.removeItem(NAME_KEY);
  });

  /** Lets the story run on for some time. */
  function play(millis: number): void {
    elapsed += millis;
    vi.advanceTimersByTime(millis);
    fixture.detectChanges();
  }

  /** Lets the story run on to the start of beat `index`. */
  function playTo(index: number): void {
    play(BEATS.slice(0, index).reduce((sum, beat) => sum + beat.millis, 0) - elapsed);
  }

  const firstBeatOf = (scene: string) => BEATS.findIndex((b) => b.scene === scene);
  const caption = () => host.querySelector('.caption')?.textContent?.replace(/\s+/g, ' ').trim();
  const played = () => sounds.played.map((p) => p.sound);

  describe('as a player who gave their name', () => {
    beforeEach(() => setUp(PLAYER));

    it('opens on the desk at 23:41: the course site on the laptop, the project due at 23:59', () => {
      expect(host.querySelector('.intro')?.getAttribute('data-scene')).toBe('dorm');
      expect(host.querySelector('canvas.room')?.getAttribute('aria-hidden')).toBe('true');
      const screen = host.querySelector('.screen')?.textContent;
      expect(screen).toContain('23:41');
      expect(screen).toContain('TaskStream');
      expect(screen).toContain('11:59 PM');
      expect(caption()).toBe(BEATS[0].caption);
    });

    it('presses Submit and gets the popup sending them to the basement, speaking in the captions', () => {
      playTo(1);
      expect(host.querySelector('.caption .speaker')?.textContent).toBe(`${PLAYER}:`);
      expect(host.querySelector('.error')).toBeNull();

      playTo(2);
      expect(host.querySelector('.error')?.textContent).toContain('basement');
      expect(caption()).toContain('BASEMENT');
    });

    it('clicks as the cursor presses Submit on the laptop', () => {
      playTo(1);
      expect(played()).toEqual([]);

      play(CLICK_AT);
      expect(played()).toEqual(['click']);
      expect(sounds.played[0].from).toBeGreaterThan(0);
    });

    it('plays the dungeon ambience instead of the menu music, and stops it at the end', () => {
      expect(sounds.ambience).toEqual(['on']);

      (host.querySelector('.skip') as HTMLButtonElement).click();
      expect(sounds.ambience).toEqual(['on', 'off']);
    });

    it("explains each thing in the maze in the group chat, with the game's own picture of it", () => {
      playTo(firstBeatOf('chat'));
      expect(host.querySelectorAll('.message').length).toBe(1);

      playTo(firstBeatOf('chat') + CHAT.length - 1);
      const icons = Array.from(host.querySelectorAll('.message .icon')).map((i) => i.getAttribute('data-icon'));
      expect(icons).toEqual(['ghost', 'gem', 'well', 'loophole', 'exit', 'hearts']);
      expect(host.querySelector('.icon[data-icon="ghost"] .sprite.ghost')).not.toBeNull();
      expect(host.querySelector('.icon[data-icon="gem"] .sprite.gem')).not.toBeNull();
      expect(host.querySelector('.icon[data-icon="exit"] .tile[data-tile="exit"]')).not.toBeNull();
      expect(host.querySelectorAll('.icon[data-icon="hearts"] .heart').length).toBe(3);
      expect(host.textContent).toContain('coffee');
      expect(host.textContent).toContain('THE BASEMENT GUIDE');
    });

    it('is the group (Adham, Saf, Jana, Youssef) talking to the player, who answers last, on the right', () => {
      expect(GROUP).toEqual(['Adham', 'Saf', 'Jana', 'Youssef']);
      playTo(firstBeatOf('chat'));
      expect(host.querySelector('.members')?.textContent).toBe(`Adham, Saf, Jana, Youssef, ${PLAYER}`);
      expect(host.querySelector('.message .text')?.textContent).toContain(PLAYER);

      playTo(firstBeatOf('chat') + CHAT.length - 1);
      const last = host.querySelector('.message:last-child');
      expect(last?.classList).toContain('mine');
      expect(last?.querySelector('.from')?.textContent).toBe(PLAYER);
      expect(last?.querySelector('.text')?.textContent).toBe('OK PRAY I MAKE IT BEFORE 23:59 🥺');
      expect(host.querySelectorAll('.message.mine').length).toBe(1);
    });

    it('pops a sound for every message as it arrives', () => {
      playTo(firstBeatOf('chat'));
      sounds.played = [];
      playTo(firstBeatOf('chat') + 1);
      expect(played()).toEqual(['message']);

      playTo(firstBeatOf('chat') + CHAT.length - 1);
      expect(played()).toEqual(CHAT.slice(1).map(() => 'message'));
    });

    it("runs through the dark basement on the game's board, the camera on him, to the running recording", () => {
      playTo(firstBeatOf('stairs'));
      const hero = () => host.querySelector('.basement app-maze-board .hero');
      expect(host.querySelector('.basement')?.classList).toContain('running');
      expect(host.querySelector('.basement .torchlight')).not.toBeNull();
      expect(hero()?.getAttribute('data-x')).toBe(`${RUN_PATH[0].x}`);
      expect(sounds.played.at(-1)?.sound).toBe('running');
      expect(sounds.played.at(-1)?.from).toBeGreaterThan(0);

      play(RUN_STEP_MILLIS * 3);
      expect(hero()?.getAttribute('data-x')).toBe(`${RUN_PATH[3].x}`);
      expect(hero()?.getAttribute('data-y')).toBe(`${RUN_PATH[3].y}`);
    });

    it('stops running, and the running sound, on the green door', () => {
      playTo(firstBeatOf('stairs'));
      play((RUN_PATH.length - 1) * RUN_STEP_MILLIS);

      const end = RUN_PATH.at(-1)!;
      const hero = host.querySelector('.basement app-maze-board .hero');
      expect([hero?.getAttribute('data-x'), hero?.getAttribute('data-y')]).toEqual([`${end.x}`, `${end.y}`]);
      expect(host.querySelector('.basement')?.classList).not.toContain('running');
      expect(sounds.stopped).toContain('running');
      // The door he stands on is the exit, glowing green.
      expect(host.querySelector('.cell[data-type="EXIT"]')).not.toBeNull();
      expect(host.querySelector('.exit-light')).not.toBeNull();
    });

    it('lasts the run on the first basement beat, so he does not wait long at the door', () => {
      const run = (RUN_PATH.length - 1) * RUN_STEP_MILLIS;
      const beat = BEATS[firstBeatOf('stairs')].millis;
      expect(beat).toBeGreaterThanOrEqual(run);
      expect(beat - run).toBeLessThanOrEqual(600);
    });

    it('shows the compass once he is at the door', () => {
      playTo(firstBeatOf('stairs'));
      expect(host.querySelector('.compass')).toBeNull();

      playTo(firstBeatOf('stairs') + 1);
      expect(host.querySelector('.compass')).not.toBeNull();
    });

    it('goes on to the maze browser when the story is over, and remembers it was seen', () => {
      playTo(BEATS.length - 1);
      expect(navigate).not.toHaveBeenCalled();

      play(BEATS[BEATS.length - 1].millis);

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mazes']);
      expect(TestBed.inject(IntroService).seen()).toBe(true);
    });

    it('skips straight to the maze browser with Skip, and remembers it was seen', () => {
      (host.querySelector('.skip') as HTMLButtonElement).click();

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mazes']);
      expect(TestBed.inject(IntroService).seen()).toBe(true);

      // The story does not carry on behind the player's back.
      play(60_000);
      expect(navigate).toHaveBeenCalledTimes(1);
    });

    it('skips with Escape too', () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(navigate).toHaveBeenCalledExactlyOnceWith(['/mazes']);
    });

    it('stops the story, the run and the sounds when the page is left some other way', () => {
      playTo(firstBeatOf('stairs'));
      fixture.destroy();
      vi.advanceTimersByTime(60_000);

      expect(navigate).not.toHaveBeenCalled();
      expect(sounds.stopped).toContain('running');
      expect(sounds.ambience.at(-1)).toBe('off');
    });

    it('tells screen readers each caption, the room and the chat, but not the pictures', () => {
      expect(host.querySelector('.caption')?.getAttribute('role')).toBe('status');
      expect(host.querySelector('.screen')?.textContent).toContain('Programming II');

      playTo(firstBeatOf('chat') + CHAT.findIndex((m) => m.icon));
      expect(host.querySelector('.messages')?.getAttribute('role')).toBe('log');
      expect(host.querySelector('.message .icon')?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  describe('before the player gave a name', () => {
    beforeEach(() => setUp(''));

    it('calls the hero by the default name', () => {
      play(BEATS[0].millis);
      expect(host.querySelector('.caption .speaker')?.textContent).toBe(`${DEFAULT_HERO_NAME}:`);
    });
  });
});
