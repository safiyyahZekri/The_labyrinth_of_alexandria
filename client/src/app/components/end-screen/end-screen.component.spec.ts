import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SOUND_KEYS, SoundSettingsService } from '../../services/sound-settings.service';
import { EndOutcome, EndScreenComponent } from './end-screen.component';

/** Stands in for the browser's Audio so tests never make real sound, and records what the component does with it. */
class FakeAudio {
  static instances: FakeAudio[] = [];
  /** What play() should return; set to a rejected promise to simulate a blocked autoplay. */
  static nextPlayResult: () => Promise<void> = () => Promise.resolve();

  volume = 1;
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
    localStorage.removeItem(SOUND_KEYS.end); // the mute button remembers its choice
  });

  it('should create', async () => {
    await render('LOST');
    expect(component).toBeTruthy();
  });

  describe('text', () => {
    it('shows the "Game Over" title for both outcomes', async () => {
      for (const outcome of ['WON', 'LOST'] as const) {
        const el = await render(outcome);
        expect(el.querySelector('.title')?.textContent?.trim()).toBe('Game Over');
      }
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
    it('is a modal dialog labelled by its title', async () => {
      const el = await render('LOST');
      const dialog = el.querySelector('[role="dialog"]')!;

      expect(dialog.getAttribute('aria-modal')).toBe('true');
      const labelId = dialog.getAttribute('aria-labelledby')!;
      expect(el.querySelector(`#${labelId}`)?.textContent?.trim()).toBe('Game Over');
    });

    it('uses real buttons that do not submit forms', async () => {
      const el = await render('LOST');
      for (const button of [...buttons(el), soundToggle(el)]) {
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
    it('plays the win sound once when it appears, at 60% volume and unmuted', async () => {
      await render('WON');

      const sound = audio();
      expect(sound.src).toBe('sounds/end-of-an-era.ogg');
      expect(sound.playCalls).toBe(1);
      expect(sound.volume).toBe(0.6);
      expect(sound.muted).toBe(false);
    });

    it('plays the game-over sound on a loss, at 60% volume and unmuted', async () => {
      await render('LOST');

      const sound = audio();
      expect(sound.src).toBe('sounds/alphix-game-over-417465.mp3');
      expect(sound.playCalls).toBe(1);
      expect(sound.volume).toBe(0.6);
      expect(sound.muted).toBe(false);
    });

    it('does not throw when the browser blocks autoplay', async () => {
      FakeAudio.nextPlayResult = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));

      await expect(render('LOST')).resolves.toBeTruthy();
      expect(audio().playCalls).toBe(1);
    });

    describe('when the browser blocks autoplay', () => {
      /** Let the rejected play() promise settle so the component starts waiting for a gesture. */
      const settle = () => new Promise((resolve) => setTimeout(resolve));

      beforeEach(() => {
        FakeAudio.nextPlayResult = () => Promise.reject(new DOMException('blocked', 'NotAllowedError'));
      });

      it('plays on the first key press or click anywhere on the page, once', async () => {
        await render('LOST');
        await settle();
        FakeAudio.nextPlayResult = () => Promise.resolve();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        document.dispatchEvent(new PointerEvent('pointerdown'));

        expect(audio().playCalls).toBe(2);
      });

      it('stays silent on a gesture when the player has muted the sound', async () => {
        const el = await render('LOST');
        await settle();
        soundToggle(el).click(); // a click() fires no pointerdown, so this only mutes
        await fixture.whenStable();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

        expect(audio().playCalls).toBe(1);
      });

      it('stops waiting for a gesture once the end screen is removed', async () => {
        await render('LOST');
        await settle();
        const sound = audio();

        fixture.destroy();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

        expect(sound.playCalls).toBe(1);
      });
    });

    it('starts muted when the player turned end screen sounds off in the settings', async () => {
      TestBed.inject(SoundSettingsService).set('end', false);
      fixture.destroy(); // the one made before the choice: it has not opened yet
      fixture = TestBed.createComponent(EndScreenComponent);
      const el = await render('WON');

      expect(audio().muted).toBe(true);
      expect(soundToggle(el).getAttribute('aria-pressed')).toBe('true');
    });

    it('remembers muting as the end screen sound choice', async () => {
      const el = await render('LOST');

      soundToggle(el).click();
      await fixture.whenStable();

      expect(TestBed.inject(SoundSettingsService).end()).toBe(false);
      expect(localStorage.getItem(SOUND_KEYS.end)).toBe('off');
    });

    it('mutes the sound and updates the toggle when clicked', async () => {
      const el = await render('LOST');
      const toggle = soundToggle(el);

      toggle.click();
      await fixture.whenStable();

      expect(audio().muted).toBe(true);
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(toggle.getAttribute('aria-label')).toBe('Unmute sound');
      expect(toggle.getAttribute('title')).toBe('Unmute sound');
    });

    it('unmutes and plays again when clicked a second time (recovers from blocked autoplay)', async () => {
      const el = await render('LOST');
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
      const el = await render('LOST');

      soundToggle(el).click();
      await fixture.whenStable();

      expect(audio().playCalls).toBe(1);
    });

    it('shows a different icon when muted', async () => {
      const el = await render('LOST');
      const iconBefore = soundToggle(el).innerHTML;

      soundToggle(el).click();
      await fixture.whenStable();

      expect(soundToggle(el).innerHTML).not.toBe(iconBefore);
      expect(soundToggle(el).querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('stops the sound when the end screen is removed', async () => {
      await render('LOST');
      const sound = audio();

      fixture.destroy();

      expect(sound.paused).toBe(true);
    });
  });
});
