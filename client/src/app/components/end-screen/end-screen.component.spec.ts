import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CellType } from '../../models/cell-type';
import { MazeLayout } from '../../models/maze';
import { Position } from '../../models/position';
import { NAME_KEY, PlayerNameService } from '../../services/player-name.service';
import { SOUND_KEYS, SoundSettingsService } from '../../services/sound-settings.service';
import { DEFAULT_HERO_NAME } from '../intro/intro.component';
import {
  CATCH_STEPS,
  COUNT_DURATION,
  COUNT_GAP,
  COUNT_LEAD,
  EndOutcome,
  EndScreenComponent,
  endTimeline,
  formatTime,
  STEP_MILLIS,
  toastsFor,
} from './end-screen.component';
import { STAMP_AT } from './office-scene';

/** Stands in for the browser's Audio so tests never make real sound, and records what the component does with it. */
class FakeAudio {
  static instances: FakeAudio[] = [];
  /** What play() should return; set to a rejected promise to simulate a blocked autoplay. */
  static nextPlayResult: () => Promise<void> = () => Promise.resolve();

  volume = 1;
  loop = false;
  muted = false;
  playCalls = 0;
  paused = false;

  constructor(public readonly src: string) {
    FakeAudio.instances.push(this);
  }

  play(): Promise<void> {
    this.playCalls++;
    this.paused = false;
    return FakeAudio.nextPlayResult();
  }

  pause(): void {
    this.paused = true;
  }

  addEventListener(): void {
    // Not needed by the tests: the sounds never end in them.
  }
}

/**
 * A small maze for the replays: a corridor along row 1 from the entrance to the exit, a well under
 * it at (3, 2).
 *   #######
 *   E.....X
 *   ###W###
 */
const MAZE: MazeLayout = {
  id: 'm',
  width: 7,
  height: 3,
  cells: ['#######', 'E.....X', '###W###'].map((row) =>
    [...row].map((c): CellType => ({ '#': 'WALL', '.': 'FLOOR', E: 'ENTRANCE', X: 'EXIT', W: 'WELL' })[c] as CellType),
  ),
};
const cells = (...xy: [number, number][]): Position[] => xy.map(([x, y]) => ({ x, y }));
/** His last run into the exit. */
const TO_EXIT = cells([2, 1], [3, 1], [4, 1], [5, 1], [6, 1]);
/** His last run, into the well. */
const TO_WELL = cells([1, 1], [2, 1], [3, 1], [3, 2]);

describe('EndScreenComponent', () => {
  let component: EndScreenComponent;
  let fixture: ComponentFixture<EndScreenComponent>;
  const originalAudio = globalThis.Audio;

  async function render(outcome: EndOutcome): Promise<HTMLElement> {
    fixture.componentRef.setInput('outcome', outcome);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  /** The message as the player reads it (the template renders spaces as non-breaking spaces). */
  function messageText(el: HTMLElement): string {
    return (el.querySelector('.message')?.textContent ?? '').replace(/\u00a0/g, ' ').trim();
  }

  function buttons(el: HTMLElement): HTMLButtonElement[] {
    return Array.from(el.querySelectorAll<HTMLButtonElement>('.btn'));
  }

  function soundToggle(el: HTMLElement): HTMLButtonElement {
    return el.querySelector<HTMLButtonElement>('.sound-toggle')!;
  }

  function audio(): FakeAudio {
    expect(FakeAudio.instances.length).toBe(1);
    return FakeAudio.instances[0];
  }

  async function advance(ms: number): Promise<void> {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    // The mute button remembers the player's choice; every test starts with sound on.
    localStorage.clear();
    FakeAudio.instances = [];
    FakeAudio.nextPlayResult = () => Promise.resolve();
    (globalThis as { Audio: unknown }).Audio = FakeAudio;
    // No canvas here (jsdom draws nothing): the pixel-art scenes are skipped, their text stays.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    await TestBed.configureTestingModule({
      imports: [EndScreenComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EndScreenComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    (globalThis as { Audio: unknown }).Audio = originalAudio;
    vi.restoreAllMocks();
    localStorage.removeItem(NAME_KEY);
  });

  it('should create', async () => {
    await render('LOST');
    expect(component).toBeTruthy();
  });

  describe('text', () => {
    it('shows "Past Due", "Try again" and "Quit" after a loss', async () => {
      const el = await render('LOST');

      expect(messageText(el)).toBe('Past Due');
      expect(buttons(el).map((b) => b.textContent?.trim())).toEqual(['Try again', 'Quit']);
    });

    it('shows "Submitted!", "Restart" and "Quit" after a win', async () => {
      const el = await render('WON');

      expect(messageText(el)).toBe('Submitted!');
      expect(buttons(el).map((b) => b.textContent?.trim())).toEqual(['Restart', 'Quit']);
    });

    it('renders the message one letter per span, with the space kept as a non-breaking space', async () => {
      const el = await render('LOST');
      const letters = Array.from(el.querySelectorAll('.message .letter')).map((s) => s.textContent);

      expect(letters).toEqual(['P', 'a', 's', 't', '\u00a0', 'D', 'u', 'e']);
    });
  });

  describe('styling by outcome', () => {
    it('marks the backdrop as won only after a win', async () => {
      let el = await render('WON');
      expect(el.querySelector('.backdrop')?.classList).toContain('won');

      el = await render('LOST');
      expect(el.querySelector('.backdrop')?.classList).not.toContain('won');
    });

    it('drips blood from a, s, u and e of "Past Due"', async () => {
      const el = await render('LOST');
      const dripping = Array.from(el.querySelectorAll('.message .letter')).map((s) =>
        s.classList.contains('blood-source'),
      );

      expect(dripping).toEqual([false, true, true, false, false, false, true, true]);
    });

    it('hangs one curved, hidden-from-screen-readers drip inside each dripping letter', async () => {
      const el = await render('LOST');

      for (const letter of Array.from(el.querySelectorAll('.blood-source'))) {
        const drip = letter.querySelectorAll('svg.drip');
        expect(drip.length).toBe(1);
        expect(drip[0].getAttribute('aria-hidden')).toBe('true');
        const route = drip[0].querySelector('.drip-stream')?.getAttribute('d');
        expect(route).toMatch(/^M15 0 C/);
        expect(drip[0].querySelector('animateMotion')?.getAttribute('path')).toBe(route);
      }
      expect(el.querySelectorAll('svg.drip').length).toBe(4);
    });

    it('drips no blood after a win', async () => {
      const el = await render('WON');
      expect(el.querySelectorAll('svg.drip').length).toBe(0);
    });
  });

  describe('accessibility', () => {
    it('is a modal dialog labelled by its title', async () => {
      const el = await render('LOST');
      const dialog = el.querySelector('[role="dialog"]')!;

      expect(dialog.getAttribute('aria-modal')).toBe('true');
      const labelId = dialog.getAttribute('aria-labelledby')!;
      expect(messageText(el.querySelector<HTMLElement>(`#${labelId}`)!.parentElement!)).toBe('Past Due');
    });

    it('uses real buttons that do not submit forms', async () => {
      const el = await render('LOST');
      for (const button of [...buttons(el), soundToggle(el), el.querySelector<HTMLButtonElement>('.skip')!]) {
        expect(button.type).toBe('button');
      }
    });

    it('tells screen readers what the pixel-art scene shows, and the chat as it comes in', async () => {
      fixture.componentRef.setInput('timeMillis', 14 * 60_000);
      const el = await render('WON');
      expect(el.querySelector('canvas.art')?.getAttribute('aria-hidden')).toBe('true');
      expect(el.querySelector('.story .visually-hidden')?.textContent).toContain('RECEIVED at 23:57');
      expect(el.querySelector('.toasts')?.getAttribute('aria-live')).toBe('polite');
    });
  });

  describe('buttons', () => {
    it('emits restart only when the restart button is clicked', async () => {
      const el = await render('LOST');
      let restarts = 0;
      let quits = 0;
      component.restart.subscribe(() => restarts++);
      component.quit.subscribe(() => quits++);

      buttons(el)[0].click();

      expect(restarts).toBe(1);
      expect(quits).toBe(0);
    });

    it('emits quit only when the quit button is clicked', async () => {
      const el = await render('WON');
      let restarts = 0;
      let quits = 0;
      component.restart.subscribe(() => restarts++);
      component.quit.subscribe(() => quits++);

      buttons(el)[1].click();

      expect(restarts).toBe(0);
      expect(quits).toBe(1);
    });
  });

  describe('the story', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    async function renderReplay(outcome: EndOutcome, trail: Position[], cause: 'ENEMY' | 'WELL' = 'ENEMY'): Promise<HTMLElement> {
      fixture.componentRef.setInput('layout', MAZE);
      fixture.componentRef.setInput('trail', trail);
      fixture.componentRef.setInput('deathCause', cause);
      return render(outcome);
    }

    const heroAt = (el: HTMLElement) => {
      const hero = el.querySelector('.replay .entity.hero');
      return hero ? [Number(hero.getAttribute('data-x')), Number(hero.getAttribute('data-y'))] : null;
    };

    it('replays his last run on the game board, a cell a step, in the dark of his torch', async () => {
      const el = await renderReplay('WON', TO_EXIT);
      expect(el.querySelector('.replay app-maze-board')).not.toBeNull();
      expect(el.querySelector('.replay .torchlight')).not.toBeNull();
      expect(el.querySelector('.replay')?.classList).toContain('running');
      expect(heroAt(el)).toEqual([2, 1]);

      await advance(STEP_MILLIS * 2);
      expect(heroAt(el)).toEqual([4, 1]);

      await advance(STEP_MILLIS * 2);
      expect(heroAt(el)).toEqual([6, 1]);
      expect(el.querySelector('.replay')?.classList).not.toContain('running');
      expect(el.querySelector('.cell[data-type="EXIT"]')).not.toBeNull();
    });

    it('wins: into the light, then the office, the stamp, the chat, and "Submitted!"', async () => {
      fixture.componentRef.setInput('timeMillis', 14 * 60_000 + 30_000);
      const el = await renderReplay('WON', TO_EXIT);
      const t = endTimeline('WON', TO_EXIT.length - 1, 'ENEMY', 3);
      const panel = el.querySelector('.panel')!;

      await advance(t.sceneAt - 1);
      expect(el.querySelector('.replay')?.classList).toContain('fading');
      expect(el.querySelector('canvas.art')).toBeNull();
      await advance(1);
      expect(el.querySelector('.replay')).toBeNull();
      expect(el.querySelector('.story')?.getAttribute('data-scene')).toBe('office');

      // The music starts as the stamp lands.
      expect(FakeAudio.instances).toEqual([]);
      await advance(STAMP_AT);
      expect(audio().src).toBe('sounds/end-of-an-era.ogg');

      await advance(t.messagesAt[2] - t.climaxAt);
      const toasts = Array.from(el.querySelectorAll('.toast')).map((m) => m.textContent?.replace(/\s+/g, ' ').trim());
      expect(toasts.length).toBe(3);
      expect(toasts[1]).toContain('SUBMITTED ✅ 23:57');
      expect(el.querySelector('.toast.mine .toast-from')?.textContent).toBe(`${DEFAULT_HERO_NAME}:`);
      expect(panel.classList).not.toContain('revealed');

      await advance(t.revealAt - t.messagesAt[2]);
      expect(panel.classList).toContain('revealed');
    });

    it('loses to a well: he runs onto it and falls, then the desk where the deadline passes', async () => {
      const el = await renderReplay('LOST', TO_WELL, 'WELL');
      const t = endTimeline('LOST', TO_WELL.length - 1, 'WELL', 3);
      expect(el.querySelectorAll('.replay .entity.enemy').length).toBe(0);

      await advance(t.endOfRunAt);
      expect(heroAt(el)).toEqual([3, 2]);
      expect(el.querySelector('.replay')?.classList).toContain('fell');

      await advance(t.sceneAt - t.endOfRunAt);
      expect(el.querySelector('.story')?.getAttribute('data-scene')).toBe('deadline');
      expect(el.querySelector('.story .visually-hidden')?.textContent).toContain('past due');
    });

    it('loses to a ghost: it chases him two cells behind and catches him where he stops', async () => {
      const trail = cells([1, 1], [2, 1], [3, 1], [4, 1]);
      const el = await renderReplay('LOST', trail, 'ENEMY');
      const ghostAt = () => {
        const ghost = el.querySelector('.replay .entity.enemy');
        return ghost ? [Number(ghost.getAttribute('data-x')), Number(ghost.getAttribute('data-y'))] : null;
      };

      await advance(STEP_MILLIS * 3);
      expect(heroAt(el)).toEqual([4, 1]);
      expect(ghostAt()).toEqual([2, 1]);
      expect(el.querySelector('.replay')?.classList).not.toContain('caught');

      await advance(STEP_MILLIS * CATCH_STEPS);
      expect(ghostAt()).toEqual([4, 1]);
      expect(el.querySelector('.replay')?.classList).toContain('caught');
    });

    it('goes straight to the office or the desk when there is nothing to replay', async () => {
      const el = await render('LOST');
      expect(el.querySelector('.replay')).toBeNull();
      expect(el.querySelector('.story')?.getAttribute('data-scene')).toBe('deadline');
    });

    it('tells the chat by the name the player gave', async () => {
      TestBed.inject(PlayerNameService).set('Laila');
      fixture.destroy();
      fixture = TestBed.createComponent(EndScreenComponent);
      const el = await render('LOST');
      await advance(endTimeline('LOST', -1, 'ENEMY', 3).messagesAt[0]);
      expect(el.querySelector('.toast')?.textContent).toContain('Laila?? 💀');
    });

    it('stops the story, the counting and the sounds when the screen goes away', async () => {
      await renderReplay('WON', TO_EXIT);
      const state = component as unknown as Record<'tick' | 'counts' | 'revealed' | 'toastsShown', object>;
      const spies = [
        vi.spyOn(state.tick as { set: () => void }, 'set'),
        vi.spyOn(state.counts as { update: () => void }, 'update'),
        vi.spyOn(state.revealed as { set: () => void }, 'set'),
        vi.spyOn(state.toastsShown as { set: () => void }, 'set'),
      ];
      fixture.destroy();
      vi.runAllTimers();
      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
    });
  });

  describe('the chat and the story clock', () => {
    it('tells the time he made it in: 23:43, when the intro left him at the door, plus the time played', () => {
      const won = toastsFor('WON', 'Laila', 10 * 60_000);
      expect(won.map((t) => t.from)).toEqual(['Saf', 'Laila', 'Jana']);
      expect(won[1]).toEqual({ from: 'Laila', mine: true, text: 'SUBMITTED ✅ 23:53' });
    });

    it('lets him in at the very last second when he took past midnight', () => {
      expect(toastsFor('WON', 'Laila', 20 * 60_000)[1].text).toContain('23:59:59 … the TA blinked');
    });

    it('has the group find out on a loss', () => {
      expect(toastsFor('LOST', 'Laila', 0).map((t) => t.text)).toEqual(['Laila?? 💀', 'F', "there's always the resit 🫡"]);
    });
  });

  describe('sound', () => {
    /** A win with reduced motion: the result at once, so its music starts as the screen opens. */
    async function renderMusic(): Promise<HTMLElement> {
      vi.stubGlobal('matchMedia', () => ({ matches: true }));
      return render('WON');
    }

    afterEach(() => vi.unstubAllGlobals());

    describe('on a win', () => {
      beforeEach(() => vi.useFakeTimers());
      afterEach(() => vi.useRealTimers());

      it('stays quiet until the stamp lands, then plays the music at full volume, looped', async () => {
        await render('WON');
        await advance(STAMP_AT - 1);
        expect(FakeAudio.instances).toEqual([]);

        await advance(1);
        const sound = audio();
        expect(sound.src).toBe('sounds/end-of-an-era.ogg');
        expect(sound.loop).toBe(true);
        expect(sound.playCalls).toBe(1);
        expect(sound.volume).toBe(1);
        expect(sound.muted).toBe(false);
      });

      it('starts the music when Skip jumps to the result', async () => {
        const el = await render('WON');
        el.querySelector<HTMLButtonElement>('.skip')!.click();

        expect(audio().src).toBe('sounds/end-of-an-era.ogg');
        expect(audio().playCalls).toBe(1);
      });

      it('does not start the music early when the sound is muted and unmuted before the stamp', async () => {
        const el = await render('WON');
        soundToggle(el).click();
        soundToggle(el).click();

        expect(FakeAudio.instances).toEqual([]);
        await advance(STAMP_AT);
        expect(audio().playCalls).toBe(1);
      });
    });

    it('plays the sad piano on a loss, from the moment the clock reaches midnight', async () => {
      vi.useFakeTimers();
      await render('LOST');
      const midnight = endTimeline('LOST', -1, 'ENEMY', 3).climaxAt;
      vi.advanceTimersByTime(midnight - 1);
      expect(FakeAudio.instances).toEqual([]);

      vi.advanceTimersByTime(1);
      vi.useRealTimers();
      expect(audio().src).toBe('sounds/sad-ending-piano.ogg');
      expect(audio().loop).toBe(true);
      expect(audio().playCalls).toBe(1);
    });

    it('starts the sad piano when Skip jumps to a loss', async () => {
      const el = await render('LOST');
      el.querySelector<HTMLButtonElement>('.skip')!.click();
      expect(audio().src).toBe('sounds/sad-ending-piano.ogg');
    });

    it('does not throw when the browser blocks autoplay', async () => {
      FakeAudio.nextPlayResult = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));

      await expect(renderMusic()).resolves.toBeTruthy();
      expect(audio().playCalls).toBe(1);
    });

    describe('when the browser blocks autoplay', () => {
      /** Let the rejected play() promise settle so the component starts waiting for a gesture. */
      const settle = () => new Promise((resolve) => setTimeout(resolve));

      beforeEach(() => {
        FakeAudio.nextPlayResult = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));
      });

      it('plays on the first key press or click anywhere on the page, once', async () => {
        await renderMusic();
        await settle();
        FakeAudio.nextPlayResult = () => Promise.resolve();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        document.dispatchEvent(new PointerEvent('pointerdown'));

        expect(audio().playCalls).toBe(2);
      });

      it('stays silent on a gesture when the player has muted the sound', async () => {
        const el = await renderMusic();
        await settle();
        soundToggle(el).click(); // a click() fires no pointerdown, so this only mutes
        await fixture.whenStable();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

        expect(audio().playCalls).toBe(1);
      });

      it('stops waiting for a gesture once the end screen is removed', async () => {
        await renderMusic();
        await settle();
        const sound = audio();

        fixture.destroy();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

        expect(sound.playCalls).toBe(1);
      });
    });

    it('starts muted when the player turned end screen sounds off in the settings', async () => {
      TestBed.inject(SoundSettingsService).set('end', false);
      expect(localStorage.getItem(SOUND_KEYS.end)).toBe('off');
      fixture.destroy();
      fixture = TestBed.createComponent(EndScreenComponent);
      component = fixture.componentInstance;
      const el = await renderMusic();

      expect(audio().muted).toBe(true);
      expect(soundToggle(el).getAttribute('aria-pressed')).toBe('true');
    });

    it('remembers the mute button as the end screen sound choice', async () => {
      const el = await renderMusic();
      soundToggle(el).click();

      expect(TestBed.inject(SoundSettingsService).end()).toBe(false);
      soundToggle(el).click();
      expect(TestBed.inject(SoundSettingsService).end()).toBe(true);
    });

    it('mutes the sound and updates the toggle when clicked', async () => {
      const el = await renderMusic();
      const toggle = soundToggle(el);

      toggle.click();
      await fixture.whenStable();

      expect(audio().muted).toBe(true);
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(toggle.getAttribute('aria-label')).toBe('Unmute sound');
      expect(toggle.getAttribute('title')).toBe('Unmute sound');
    });

    it('unmutes and plays again when clicked a second time (recovers from blocked autoplay)', async () => {
      const el = await renderMusic();
      const toggle = soundToggle(el);

      toggle.click();
      await fixture.whenStable();
      toggle.click();
      await fixture.whenStable();

      expect(audio().muted).toBe(false);
      expect(audio().playCalls).toBe(2);
      expect(toggle.getAttribute('aria-pressed')).toBe('false');
      expect(toggle.getAttribute('aria-label')).toBe('Mute sound');
    });

    it('shows a different icon when muted', async () => {
      const el = await renderMusic();
      const iconBefore = soundToggle(el).innerHTML;

      soundToggle(el).click();
      await fixture.whenStable();

      expect(soundToggle(el).innerHTML).not.toBe(iconBefore);
      expect(soundToggle(el).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('stops the sound when the end screen is removed', async () => {
      await renderMusic();
      const sound = audio();

      fixture.destroy();

      expect(sound.paused).toBe(true);
    });
  });

  describe('stats', () => {
    /** Milliseconds for one card to count up and the pause after it (the count rounds up to whole steps). */
    const PER_CARD = COUNT_DURATION + 60 + COUNT_GAP;
    const REVEAL = endTimeline('WON', -1, 'ENEMY', 3).revealAt;

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    async function renderWin(): Promise<HTMLElement> {
      fixture.componentRef.setInput('turns', 42);
      fixture.componentRef.setInput('gems', 7);
      fixture.componentRef.setInput('timesDied', 2);
      fixture.componentRef.setInput('timeMillis', 205_400);
      return render('WON');
    }

    function values(el: HTMLElement): string[] {
      return Array.from(el.querySelectorAll('.stat-value')).map((v) => v.textContent!.trim());
    }

    function shown(el: HTMLElement): number {
      return el.querySelectorAll('.stat.shown').length;
    }

    it('shows turns, gems, times died and time cards', async () => {
      const el = await renderWin();
      const labels = Array.from(el.querySelectorAll('.stat-label')).map((l) => l.textContent!.trim());
      expect(labels).toEqual(['Turns', 'Gems', 'Times died', 'Time']);
      expect(values(el)).toEqual(['0', '0', '0', '0:00']);
      expect(shown(el)).toBe(0);
    });

    it('shows the title, cards and buttons only after the story', async () => {
      const el = await renderWin();
      const panel = el.querySelector('.panel')!;
      await advance(REVEAL - 1);
      expect(panel.classList).not.toContain('revealed');
      await advance(1);
      expect(panel.classList).toContain('revealed');
    });

    it('counts each card up from 0 in turn', async () => {
      const el = await renderWin();

      await advance(REVEAL + COUNT_LEAD + COUNT_DURATION / 2);
      expect(shown(el)).toBe(1);
      const halfway = Number(values(el)[0]);
      expect(halfway).toBeGreaterThan(0);
      expect(halfway).toBeLessThan(42);
      expect(values(el).slice(1)).toEqual(['0', '0', '0:00']);

      await advance(COUNT_DURATION / 2 + 60 + COUNT_GAP);
      expect(values(el)[0]).toBe('42');
      expect(shown(el)).toBe(2);

      await advance(PER_CARD * 3);
      expect(values(el)).toEqual(['42', '7', '2', '3:25']);
    });

    it('counts the same cards up on a loss, the gem bloody', async () => {
      fixture.componentRef.setInput('turns', 12);
      fixture.componentRef.setInput('gems', 3);
      fixture.componentRef.setInput('timesDied', 2);
      fixture.componentRef.setInput('timeMillis', 205_400);
      const el = await render('LOST');
      await advance(60_000);
      expect(shown(el)).toBe(4);
      expect(values(el)).toEqual(['12', '3', '2', '3:25']);
      expect(el.querySelector<HTMLImageElement>('.stat-icon.gem')!.getAttribute('src')).toBe('sprites/stat-gem-bloody.png');
      expect(el.querySelector('.gem-drop')).not.toBeNull();
    });

    it('shows the time played as a clock, in whole seconds, with an hourglass', async () => {
      const el = await renderWin();
      const time = el.querySelectorAll('.stat')[3];
      expect(time.querySelector('.stat-icon')!.getAttribute('src')).toBe('sprites/stat-hourglass.png');
      expect(time.getAttribute('aria-label')).toBe('Time: 3:25'); // 205.4 s
    });

    it('writes times like a clock', () => {
      expect(formatTime(0)).toBe('0:00');
      expect(formatTime(7)).toBe('0:07');
      expect(formatTime(205)).toBe('3:25');
      expect(formatTime(3729)).toBe('1:02:09');
    });

    it('names each card with its final number for screen readers', async () => {
      const el = await renderWin();
      const names = Array.from(el.querySelectorAll('.stat')).map((s) => s.getAttribute('aria-label'));
      expect(names).toEqual(['Turns: 42', 'Gems: 7', 'Times died: 2', 'Time: 3:25']);
    });
  });

  describe('skip', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    async function renderWithStats(outcome: EndOutcome): Promise<HTMLElement> {
      fixture.componentRef.setInput('turns', 12);
      fixture.componentRef.setInput('gems', 3);
      fixture.componentRef.setInput('timesDied', 2);
      fixture.componentRef.setInput('timeMillis', 205_400);
      fixture.componentRef.setInput('layout', MAZE);
      fixture.componentRef.setInput('trail', TO_EXIT);
      return render(outcome);
    }

    function skipButton(el: HTMLElement): HTMLButtonElement | null {
      return el.querySelector<HTMLButtonElement>('.skip');
    }

    function values(el: HTMLElement): string[] {
      return Array.from(el.querySelectorAll('.stat-value')).map((v) => v.textContent!.trim());
    }

    function expectResultShown(el: HTMLElement): void {
      expect(el.querySelector('.panel')!.classList).toContain('revealed');
      expect(el.querySelectorAll('.stat.shown').length).toBe(4);
      expect(values(el)).toEqual(['12', '3', '2', '3:25']);
    }

    it('goes straight to the result, with the last scene at its end and every message', async () => {
      const el = await renderWithStats('LOST');
      skipButton(el)!.click();
      fixture.detectChanges();

      expectResultShown(el);
      expect(el.querySelector('.replay')).toBeNull();
      expect(el.querySelector('.story')?.getAttribute('data-scene')).toBe('deadline');
      expect(el.querySelectorAll('.toast').length).toBe(3);
      // Nothing is left to come in or count up from 0 again.
      await advance(60_000);
      expectResultShown(el);
    });

    it('takes the Skip button away once the result is showing', async () => {
      const el = await renderWithStats('LOST');
      await advance(60_000);
      expect(skipButton(el)).toBeNull();
    });

    for (const key of [' ', 'Enter', 'Escape']) {
      it(`skips on ${key === ' ' ? 'Space' : key}`, async () => {
        const el = await renderWithStats('LOST');
        document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
        fixture.detectChanges();
        expectResultShown(el);
      });
    }

    it('ignores other keys, and leaves Space to a button that has the focus', async () => {
      const el = await renderWithStats('LOST');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
      soundToggle(el).dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
      fixture.detectChanges();
      expect(el.querySelector('.panel')!.classList).not.toContain('revealed');
    });

    it('skips a win to the stamped office', async () => {
      const el = await renderWithStats('WON');
      skipButton(el)!.click();
      fixture.detectChanges();
      expectResultShown(el);
      expect(el.querySelector('.story')?.getAttribute('data-scene')).toBe('office');
    });
  });
});
