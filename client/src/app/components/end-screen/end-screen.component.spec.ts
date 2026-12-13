import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  COUNT_DURATION,
  COUNT_GAP,
  COUNT_LEAD,
  COUNT_START_DELAY,
  EndOutcome,
  EndScreenComponent,
  formatTime,
  HERO_TIMELINE,
  STOP_AT,
  WIN_PRELUDE,
} from './end-screen.component';
import { MAZE_DEATH_ENDS_AT } from '../maze-death-scene/maze-death-scene.component';
import { SOUND_KEYS, SoundSettingsService } from '../../services/sound-settings.service';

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
    return (el.querySelector('.message')?.textContent ?? '').replace(/ /g, ' ').trim();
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

  beforeEach(async () => {
    // The mute button remembers the player's choice; every test starts with sound on.
    localStorage.clear();
    FakeAudio.instances = [];
    FakeAudio.nextPlayResult = () => Promise.resolve();
    (globalThis as { Audio: unknown }).Audio = FakeAudio;

    await TestBed.configureTestingModule({
      imports: [EndScreenComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EndScreenComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    (globalThis as { Audio: unknown }).Audio = originalAudio;
  });

  it('should create', async () => {
    await render('LOST');
    expect(component).toBeTruthy();
  });

  describe('text', () => {
    it('has no "Game Over" title on a loss: "You Lost" says it', async () => {
      const el = await render('LOST');
      expect(el.querySelector('.title')).toBeNull();
      expect(el.textContent).not.toContain('Game Over');
    });

    it('has no "Game Over" title on a win', async () => {
      const el = await render('WON');
      expect(el.querySelector('.title')).toBeNull();
      expect(el.textContent).not.toContain('Game Over');
    });

    it('shows "You Lost", "Try again" and "Quit" after a loss', async () => {
      const el = await render('LOST');

      expect(messageText(el)).toBe('You Lost');
      expect(buttons(el).map((b) => b.textContent?.trim())).toEqual(['Try again', 'Quit']);
    });

    it('shows "You Won", "Restart" and "Quit" after a win', async () => {
      const el = await render('WON');

      expect(messageText(el)).toBe('You Won');
      expect(buttons(el).map((b) => b.textContent?.trim())).toEqual(['Restart', 'Quit']);
    });

    it('renders the message one letter per span, with the space kept as a non-breaking space', async () => {
      const el = await render('LOST');
      const letters = Array.from(el.querySelectorAll('.message .letter')).map((s) => s.textContent);

      expect(letters).toEqual(['Y', 'o', 'u', ' ', 'L', 'o', 's', 't']);
    });

    it('updates the message and button label when the outcome changes', async () => {
      let el = await render('LOST');
      expect(messageText(el)).toBe('You Lost');

      el = await render('WON');
      expect(messageText(el)).toBe('You Won');
      expect(buttons(el)[0].textContent?.trim()).toBe('Restart');
    });
  });

  describe('styling by outcome', () => {
    it('marks the backdrop as won only after a win', async () => {
      let el = await render('WON');
      expect(el.querySelector('.backdrop')?.classList).toContain('won');

      el = await render('LOST');
      expect(el.querySelector('.backdrop')?.classList).not.toContain('won');
    });

    it('drips blood from letters 1, 4, 5 and 6 after a loss', async () => {
      const el = await render('LOST');
      const dripping = Array.from(el.querySelectorAll('.message .letter')).map((s) =>
        s.classList.contains('blood-source'),
      );

      expect(dripping).toEqual([false, true, false, false, true, true, true, false]);
    });

    it('hangs one curved, hidden-from-screen-readers drip inside each dripping letter', async () => {
      const el = await render('LOST');

      for (const letter of Array.from(el.querySelectorAll('.blood-source'))) {
        const drip = letter.querySelectorAll('svg.drip');
        expect(drip.length).toBe(1);
        expect(drip[0].getAttribute('aria-hidden')).toBe('true');
        // A cubic curve, not a straight bar, and the drop follows that same curve.
        const route = drip[0].querySelector('.drip-stream')?.getAttribute('d');
        expect(route).toMatch(/^M15 0 C/);
        expect(drip[0].querySelector('animateMotion')?.getAttribute('path')).toBe(route);
      }
      expect(el.querySelectorAll('svg.drip').length).toBe(4);
    });

    it('drips no blood after a win', async () => {
      const el = await render('WON');
      expect(el.querySelectorAll('.blood-source').length).toBe(0);
      expect(el.querySelectorAll('svg.drip').length).toBe(0);
    });
  });

  describe('accessibility', () => {
    it('is a modal dialog labelled by "You Lost" on a loss', async () => {
      const el = await render('LOST');
      const dialog = el.querySelector('[role="dialog"]')!;

      expect(dialog.getAttribute('aria-modal')).toBe('true');
      const labelId = dialog.getAttribute('aria-labelledby')!;
      expect(messageText(el.querySelector<HTMLElement>(`#${labelId}`)!.parentElement!)).toBe('You Lost');
    });

    it('is labelled by "You Won" on a win', async () => {
      const el = await render('WON');
      const labelId = el.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')!;
      expect(messageText(el.querySelector<HTMLElement>(`#${labelId}`)!.parentElement!)).toBe('You Won');
    });

    it('uses real buttons that do not submit forms', async () => {
      const el = await render('LOST');
      for (const button of [...buttons(el), soundToggle(el), el.querySelector<HTMLButtonElement>('.skip')!]) {
        expect(button.type).toBe('button');
      }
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

  describe('sound', () => {
    /** A win with reduced motion: no maze opening, so its music starts as the screen opens. */
    async function renderMusic(): Promise<HTMLElement> {
      vi.stubGlobal('matchMedia', () => ({ matches: true }));
      return render('WON');
    }

    afterEach(() => vi.unstubAllGlobals());

    /** A win, out of its maze opening: the castle scene, with its lightning and its steel door. */
    async function renderCastle(): Promise<HTMLElement> {
      const el = await render('WON');
      vi.advanceTimersByTime(WIN_PRELUDE);
      fixture.detectChanges();
      return el;
    }

    describe('on a win', () => {
      beforeEach(() => vi.useFakeTimers());
      afterEach(() => vi.useRealTimers());

      it('stays quiet while he is still in the maze', async () => {
        await render('WON');
        vi.advanceTimersByTime(WIN_PRELUDE - 1);

        expect(FakeAudio.instances.filter((a) => a.src === 'sounds/end-of-an-era.ogg')).toEqual([]);
      });

      it('starts the music when Skip jumps out of the maze', async () => {
        const el = await render('WON');
        el.querySelector<HTMLButtonElement>('.skip')!.click();

        expect(audio().src).toBe('sounds/end-of-an-era.ogg');
        expect(audio().playCalls).toBe(1);
      });

      it('does not start the music early when the sound is muted and unmuted in the maze', async () => {
        const el = await render('WON');
        soundToggle(el).click();
        soundToggle(el).click();

        expect(FakeAudio.instances).toEqual([]);
        vi.advanceTimersByTime(WIN_PRELUDE);
        expect(audio().playCalls).toBe(1);
      });
    });

    it('plays the win sound once he is out of the maze, at 60% volume and unmuted', async () => {
      vi.useFakeTimers();
      await render('WON');
      vi.advanceTimersByTime(WIN_PRELUDE);
      vi.useRealTimers();

      const sound = audio();
      expect(sound.src).toBe('sounds/end-of-an-era.ogg');
      expect(sound.loop).toBe(true);
      expect(sound.playCalls).toBe(1);
      expect(sound.volume).toBe(0.6);
      expect(sound.muted).toBe(false);
    });

    it('plays no music as a loss opens: its scene makes the sounds', async () => {
      await render('LOST');

      expect(FakeAudio.instances).toEqual([]);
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

    it('does not call play again when muting', async () => {
      const el = await renderMusic();

      soundToggle(el).click();
      await fixture.whenStable();

      expect(audio().playCalls).toBe(1);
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

    describe('thunder', () => {
      beforeEach(() => vi.useFakeTimers());
      afterEach(() => vi.useRealTimers());

      function strike(el: HTMLElement, bolt = 'b1', type = 'animationstart'): void {
        el.querySelector(`.bolt.${bolt}`)!.dispatchEvent(new Event(type));
      }

      function thunders(): FakeAudio[] {
        return FakeAudio.instances.filter((a) => a.src === 'sounds/thunder-clap.mp3');
      }

      it('claps when lightning strikes, at half volume', async () => {
        const el = await renderCastle();
        expect(thunders().length).toBe(0);

        strike(el);

        expect(thunders().length).toBe(1);
        expect(thunders()[0].volume).toBe(0.5);
        expect(thunders()[0].playCalls).toBe(1);
      });

      it('lets a clap roll on instead of starting another over it, then claps again once it is over', async () => {
        const el = await renderCastle();
        strike(el, 'b3');
        strike(el, 'b1', 'animationiteration');
        expect(thunders()[0].playCalls).toBe(1);

        thunders()[0].paused = true; // the clap has died away
        strike(el, 'b2');
        expect(thunders().length).toBe(1); // the same sound, played again
        expect(thunders()[0].playCalls).toBe(2);
      });

      it('stays silent while the sound is muted, and muting stops a rolling clap', async () => {
        const el = await renderCastle();
        strike(el);
        soundToggle(el).click();
        expect(thunders()[0].paused).toBe(true);

        thunders()[0].paused = true;
        strike(el, 'b2');
        expect(thunders()[0].playCalls).toBe(1);
      });

      it('stops the thunder when the end screen is removed', async () => {
        const el = await renderCastle();
        strike(el);
        fixture.destroy();
        expect(thunders()[0].paused).toBe(true);
      });
    });

    describe('door slam', () => {
      beforeEach(() => vi.useFakeTimers());
      afterEach(() => vi.useRealTimers());

      /** The scene box's CSS animation starting, as the browser reports it (names get a scoping prefix). */
      function sceneAnimation(el: HTMLElement, name: string, from = '.scene-box'): void {
        const event = new Event('animationstart', { bubbles: true });
        Object.defineProperty(event, 'animationName', { value: `_ngcontent-ng-c1_${name}` });
        el.querySelector(from)!.dispatchEvent(event);
      }

      function slams(): FakeAudio[] {
        return FakeAudio.instances.filter((a) => a.src === 'sounds/door-slam.mp3');
      }

      it('slams as loud as it goes when the screen shakes with the door, each time', async () => {
        const el = await renderCastle();
        sceneAnimation(el, 'slam-shake');
        sceneAnimation(el, 'slam-shake');
        expect(slams().length).toBe(2);
        expect(slams().every((slam) => slam.volume === 1 && slam.playCalls === 1)).toBe(true);
      });

      it('ignores the other animations of the scene, and those inside it', async () => {
        const el = await renderCastle();
        sceneAnimation(el, 'eye-glare');
        sceneAnimation(el, 'slam-shake', '.bolt.b1');
        expect(slams().length).toBe(0);
      });

      it('stays silent while muted, and once the result is showing (Skip jumps over the slams)', async () => {
        const el = await renderCastle();
        soundToggle(el).click();
        sceneAnimation(el, 'slam-shake');
        soundToggle(el).click();
        el.querySelector<HTMLButtonElement>('.skip')!.click();
        fixture.detectChanges();
        sceneAnimation(el, 'slam-shake');
        expect(slams().length).toBe(0);
      });

      it('stops a slam when the end screen is removed', async () => {
        const el = await renderCastle();
        sceneAnimation(el, 'slam-shake');
        fixture.destroy();
        expect(slams()[0].paused).toBe(true);
      });
    });
  });

  describe('win stats', () => {
    /** Milliseconds for one card to count up and the pause after it (the count rounds up to whole steps). */
    const PER_CARD = COUNT_DURATION + 60 + COUNT_GAP;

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

    async function advance(ms: number): Promise<void> {
      vi.advanceTimersByTime(ms);
      fixture.detectChanges();
    }

    it('shows turns, gems and times died cards on a win', async () => {
      const el = await renderWin();
      const labels = Array.from(el.querySelectorAll('.stat-label')).map((l) => l.textContent!.trim());
      expect(labels).toEqual(['Turns', 'Gems', 'Times died', 'Time']);
      expect(values(el)).toEqual(['0', '0', '0', '0:00']);
      expect(shown(el)).toBe(0);
    });

    it('counts the same cards up on a loss, once the maze scene is over', async () => {
      fixture.componentRef.setInput('turns', 12);
      fixture.componentRef.setInput('gems', 3);
      fixture.componentRef.setInput('timesDied', 2);
      fixture.componentRef.setInput('timeMillis', 205_400);
      const el = await render('LOST');
      const labels = Array.from(el.querySelectorAll('.stat-label')).map((l) => l.textContent!.trim());
      expect(labels).toEqual(['Turns', 'Gems', 'Times died', 'Time']);
      await advance(MAZE_DEATH_ENDS_AT + COUNT_LEAD - 1);
      expect(shown(el)).toBe(0);
      await advance(1);
      expect(shown(el)).toBe(1);
      await advance(60_000);
      expect(shown(el)).toBe(4);
      expect(values(el)).toEqual(['12', '3', '2', '3:25']);
      expect(el.querySelector<HTMLImageElement>('.stat-icon.gem')!.getAttribute('src')).toBe('sprites/stat-gem-bloody.png');
      expect(el.querySelector('.gem-drop')).not.toBeNull();
    });

    describe('a loss: he dies in the maze, the way he lost his last life', () => {
      async function renderMazeLoss(cause: 'ENEMY' | 'WELL'): Promise<HTMLElement> {
        fixture.componentRef.setInput('deathCause', cause);
        return render('LOST');
      }

      for (const cause of ['ENEMY', 'WELL'] as const) {
        it(`plays the maze death by ${cause === 'WELL' ? 'a well' : 'the enemies'}, with no castle scene`, async () => {
          const el = await renderMazeLoss(cause);
          const scene = el.querySelector('.maze-scene')!;
          expect(scene.classList).toContain(cause === 'WELL' ? 'well' : 'enemy');
          expect(scene.classList).not.toContain('escape');
          expect(el.querySelector('.runner')).toBeNull();
        });
      }

      it('shows the loss text, stats and buttons once the maze scene is over', async () => {
        const el = await renderMazeLoss('WELL');
        const panel = el.querySelector('.panel')!;
        await advance(MAZE_DEATH_ENDS_AT - 1);
        expect(panel.classList).not.toContain('revealed');
        await advance(1);
        expect(panel.classList).toContain('revealed');
      });

    });

    it('opens a win in the maze, running into the light, then plays the escape', async () => {
      const el = await renderWin();
      expect(el.querySelector('.maze-scene.escape')).not.toBeNull();
      expect(el.querySelector('.runner')).toBeNull();

      await advance(WIN_PRELUDE - 1);
      expect(el.querySelector('.runner')).toBeNull();
      await advance(1);
      expect(el.querySelector('app-maze-death-scene')).toBeNull();
      expect(el.querySelector('.runner')).not.toBeNull();
      expect(el.querySelector('.light-fade')).not.toBeNull();
    });

    it('plays the escape: run, look back, run on, rest, realise, then cheer for good', async () => {
      const el = await renderWin();
      await advance(WIN_PRELUDE);
      const phase = () => el.querySelector('.runner')!.getAttribute('data-phase');
      expect(phase()).toBe('run');

      let now = 0;
      for (const [name, at] of HERO_TIMELINE.slice(1)) {
        await advance(at - now - 1);
        expect(phase()).not.toBe(name);
        await advance(1);
        expect(phase()).toBe(name);
        now = at;
      }
      await advance(60_000);
      expect(phase()).toBe('cheer');
    });

    it('shows the title, cards and buttons only once the hero stops running', async () => {
      const el = await renderWin();
      const panel = el.querySelector('.panel')!;
      expect(panel.classList).not.toContain('revealed');

      await advance(WIN_PRELUDE + STOP_AT - 1);
      expect(panel.classList).not.toContain('revealed');
      expect(shown(el)).toBe(0);

      await advance(1);
      expect(panel.classList).toContain('revealed');
    });

    it('counts each card up from 0 in turn after the hero stops', async () => {
      const el = await renderWin();

      await advance(COUNT_START_DELAY + COUNT_DURATION / 2);
      expect(shown(el)).toBe(1);
      const halfway = Number(values(el)[0]);
      expect(halfway).toBeGreaterThan(0);
      expect(halfway).toBeLessThan(42);
      expect(values(el).slice(1)).toEqual(['0', '0', '0:00']);

      await advance(COUNT_DURATION / 2 + 60 + COUNT_GAP);
      expect(values(el)[0]).toBe('42');
      expect(shown(el)).toBe(2);

      await advance(PER_CARD);
      expect(values(el)[1]).toBe('7');

      await advance(PER_CARD);
      expect(values(el).slice(0, 3)).toEqual(['42', '7', '2']);
      expect(shown(el)).toBe(4);

      await advance(PER_CARD);
      expect(values(el)).toEqual(['42', '7', '2', '3:25']);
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

    it('stops counting, and the rest of the scene, when the screen goes away', async () => {
      await renderWin();
      const state = component as unknown as Record<'counts' | 'phase' | 'revealed' | 'preludeOver', object>;
      const spies = [
        vi.spyOn(state.counts as { update: () => void }, 'update'),
        vi.spyOn(state.phase as { set: () => void }, 'set'),
        vi.spyOn(state.revealed as { set: () => void }, 'set'),
        vi.spyOn(state.preludeOver as { set: () => void }, 'set'),
      ];
      fixture.destroy();
      vi.runAllTimers();
      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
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

    it('goes straight to the result, with the final numbers, when Skip is clicked', async () => {
      const el = await renderWithStats('LOST');
      expect(skipButton(el)!.type).toBe('button');

      skipButton(el)!.click();
      fixture.detectChanges();

      expectResultShown(el);
      // The maze scene stays, at its end.
      expect(el.querySelector('app-maze-death-scene')).not.toBeNull();
      // Nothing is left to come in or count up from 0 again.
      vi.advanceTimersByTime(60_000);
      fixture.detectChanges();
      expectResultShown(el);
    });

    it('takes the Skip button away once the result is showing', async () => {
      const el = await renderWithStats('LOST');
      vi.advanceTimersByTime(MAZE_DEATH_ENDS_AT);
      fixture.detectChanges();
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

    it('skips a win to the hero cheering, even from the maze opening', async () => {
      const el = await renderWithStats('WON');
      skipButton(el)!.click();
      fixture.detectChanges();
      expectResultShown(el);
      expect(el.querySelector('.runner')!.getAttribute('data-phase')).toBe('cheer');
    });
  });
});
