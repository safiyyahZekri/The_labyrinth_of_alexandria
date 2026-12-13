import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { INTRO_KEY, IntroService } from '../../services/intro.service';
import { MenuMusicService } from '../../services/menu-music.service';
import { NAME_KEY, PlayerNameService } from '../../services/player-name.service';
import { SOUND_KEYS, SoundSettingsService } from '../../services/sound-settings.service';
import { CREDITS, StartScreenComponent } from './start-screen.component';
import { START_MAZE_MAP } from './start-maze-map';
import { WANDERER_COUNT } from './wanderers';

describe('StartScreenComponent', () => {
  let fixture: ComponentFixture<StartScreenComponent>;
  let navigate: ReturnType<typeof vi.spyOn>;
  let host: HTMLElement;

  beforeEach(async () => {
    // Most tests are about a returning player; the name popup's own tests clear this first.
    localStorage.setItem(NAME_KEY, 'Adham');
    await TestBed.configureTestingModule({
      imports: [StartScreenComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(StartScreenComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem(INTRO_KEY);
    for (const key of Object.values(SOUND_KEYS)) {
      localStorage.removeItem(key);
    }
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function button(selector: string): HTMLButtonElement {
    return host.querySelector(selector) as HTMLButtonElement;
  }

  async function click(selector: string): Promise<void> {
    button(selector).click();
    await settle();
  }

  async function pressEscape(selector: string): Promise<void> {
    host.querySelector(selector)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
  }

  /** Creates the page as a returning player sees it: straight on the menu. */
  async function openMenu(): Promise<void> {
    await settle();
  }

  describe('menu', () => {
    it('opens on the title and three buttons, Start Game, Settings and Credits', async () => {
      await openMenu();

      const buttons = Array.from(host.querySelectorAll('.menu .menu-btn')).map((b) => b.textContent?.trim());
      expect(buttons).toEqual(['Start Game', 'Settings', 'Credits']);
      const lines = Array.from(host.querySelectorAll('.logo-text span')).map((s) => s.textContent?.trim());
      expect(lines.join(' ')).toBe('The Labyrinth of Alexandria');
    });

    it('hides the painted title from screen readers, since the app frame already has the heading', async () => {
      await openMenu();
      expect(host.querySelector('.logo')?.getAttribute('aria-hidden')).toBe('true');
      expect(host.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('plays the intro story from Start Game the first time', async () => {
      await openMenu();
      await click('.start-game');

      expect(navigate).toHaveBeenCalledWith(['/intro']);
    });

    it('opens the maze browser from Start Game once the intro has been seen', async () => {
      TestBed.inject(IntroService).markSeen();
      await openMenu();
      await click('.start-game');

      expect(navigate).toHaveBeenCalledWith(['/mazes']);
    });
  });

  describe('name popup', () => {
    function nameInput(): HTMLInputElement {
      return host.querySelector('input[name="savedName"]') as HTMLInputElement;
    }

    async function typeSavedName(name: string): Promise<void> {
      nameInput().value = name;
      nameInput().dispatchEvent(new Event('input'));
      await settle();
    }

    /** Opens the page as someone who has never given a name (the page made in beforeEach had one). */
    async function openFirstVisit(): Promise<void> {
      fixture.destroy();
      TestBed.inject(PlayerNameService).set('');
      fixture = TestBed.createComponent(StartScreenComponent);
      host = fixture.nativeElement;
      await settle();
    }

    async function submitName(): Promise<void> {
      host.querySelector('.name-popup')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
    }

    it('asks for the name on the first visit, before the menu, with the cursor in the box', async () => {
      await openFirstVisit();

      expect(host.querySelector('.name-popup')).not.toBeNull();
      expect(host.querySelector('.menu')).toBeNull();
      expect(document.activeElement).toBe(nameInput());
      expect(host.querySelector('.cancel-name')).toBeNull();
      expect(button('.name-popup .primary').disabled).toBe(true);

      await typeSavedName('   ');
      expect(button('.name-popup .primary').disabled).toBe(true);
      await pressEscape('.name-popup');
      expect(host.querySelector('.name-popup')).not.toBeNull();
    });

    it('saves the trimmed name in the browser and shows the menu with it', async () => {
      await openFirstVisit();

      await typeSavedName('  Jana ');
      await submitName();

      expect(localStorage.getItem(NAME_KEY)).toBe('Jana');
      expect(host.querySelector('.name-popup')).toBeNull();
      expect(host.querySelector('.playing-as')?.textContent).toContain('Jana');
      expect(document.activeElement).toBe(button('.start-game'));
    });

    it('shares the saved name with other pages through PlayerNameService', async () => {
      await openMenu();
      await click('.change-name');
      await typeSavedName('Jana');
      await submitName();

      expect(TestBed.inject(PlayerNameService).name()).toBe('Jana');
    });

    it('does not ask a returning player, and shows who is playing', async () => {
      await openMenu();

      expect(host.querySelector('.name-popup')).toBeNull();
      expect(host.querySelector('.playing-as strong')?.textContent).toBe('Adham');
    });

    it('lets the player change the name, or cancel with Cancel or Escape', async () => {
      await openMenu();

      await click('.change-name');
      expect(nameInput().value).toBe('Adham');
      await typeSavedName('Safiyyah');
      await click('.cancel-name');
      expect(localStorage.getItem(NAME_KEY)).toBe('Adham');
      expect(document.activeElement).toBe(button('.change-name'));

      await click('.change-name');
      await pressEscape('.name-popup');
      expect(host.querySelector('.menu')).not.toBeNull();

      await click('.change-name');
      await typeSavedName('Safiyyah');
      await submitName();
      expect(localStorage.getItem(NAME_KEY)).toBe('Safiyyah');
      expect(host.querySelector('.playing-as strong')?.textContent).toBe('Safiyyah');
    });
  });

  describe('settings', () => {
    function soundSwitch(group: string): HTMLButtonElement {
      return button(`.sound-option[data-group="${group}"]`);
    }

    it('shows a switch for menu music, game sounds and the end screen, all on at first', async () => {
      await openMenu();
      await click('.show-settings');

      const switches = Array.from(host.querySelectorAll('.sound-option'));
      expect(switches.map((s) => s.getAttribute('data-group'))).toEqual(['menu', 'game', 'end']);
      expect(switches.every((s) => s.getAttribute('aria-checked') === 'true')).toBe(true);
      expect(switches.every((s) => s.getAttribute('role') === 'switch')).toBe(true);
      expect(document.activeElement).toBe(button('.settings .back'));
    });

    it('turns game sounds and end screen sounds off and on, and remembers it', async () => {
      await openMenu();
      await click('.show-settings');
      const settings = TestBed.inject(SoundSettingsService);

      await click('.sound-option[data-group="game"]');
      await click('.sound-option[data-group="end"]');
      expect(settings.game()).toBe(false);
      expect(settings.end()).toBe(false);
      expect(soundSwitch('game').getAttribute('aria-checked')).toBe('false');
      expect(soundSwitch('game').querySelector('.switch')?.textContent?.trim()).toBe('Off');
      expect(localStorage.getItem(SOUND_KEYS.game)).toBe('off');

      await click('.sound-option[data-group="game"]');
      expect(settings.game()).toBe(true);
      expect(soundSwitch('game').querySelector('.switch')?.textContent?.trim()).toBe('On');
    });

    it('turns the menu music off through the music service, like the corner button', async () => {
      await openMenu();
      await click('.show-settings');
      const setOn = vi.spyOn(TestBed.inject(MenuMusicService), 'setOn');

      await click('.sound-option[data-group="menu"]');

      expect(setOn).toHaveBeenCalledWith(false);
      expect(TestBed.inject(SoundSettingsService).menu()).toBe(false);
      expect(soundSwitch('menu').getAttribute('aria-checked')).toBe('false');
    });

    it('goes back to the menu with Back or Escape, focusing the Settings button', async () => {
      await openMenu();
      await click('.show-settings');
      await click('.settings .back');

      expect(host.querySelector('.settings')).toBeNull();
      expect(document.activeElement).toBe(button('.show-settings'));

      await click('.show-settings');
      await pressEscape('.settings');
      expect(host.querySelector('.menu')).not.toBeNull();
    });

    it('plays the intro again from Watch the intro, even after it has been seen', async () => {
      TestBed.inject(IntroService).markSeen();
      await openMenu();
      await click('.show-settings');
      await click('.watch-intro');

      expect(navigate).toHaveBeenCalledWith(['/intro']);
    });
  });

  describe('credits', () => {
    it('lists the team from Credits', async () => {
      await openMenu();
      await click('.show-credits');

      const names = Array.from(host.querySelectorAll('.credits-list li')).map((li) => li.textContent?.trim());
      expect(names).toEqual([...CREDITS]);
      expect(host.querySelector('.credits h2')?.textContent).toContain('Credits');
      expect(document.activeElement).toBe(button('.credits .back'));
    });

    it('goes back to the menu with Back or Escape, focusing the Credits button', async () => {
      await openMenu();
      await click('.show-credits');
      await click('.credits .back');

      expect(host.querySelector('.credits')).toBeNull();
      expect(document.activeElement).toBe(button('.show-credits'));

      await click('.show-credits');
      await pressEscape('.credits');
      expect(host.querySelector('.menu')).not.toBeNull();
    });
  });

  describe('background', () => {
    it('puts the hooded enemies on floor cells of the background maze', async () => {
      await openMenu();

      const enemies = Array.from(host.querySelectorAll<HTMLElement>('.stage .wanderer'));
      expect(enemies.length).toBe(WANDERER_COUNT);
      const { cell, offsetX, offsetY, rows } = START_MAZE_MAP;
      for (const enemy of enemies) {
        const [, px, py] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(enemy.style.transform)!.map(Number);
        expect(rows[Math.round(py / cell - offsetY)][Math.round(px / cell - offsetX)]).toBe('.');
      }
    });

    it('lights the exit arch of the background maze, as the game shows an exit', async () => {
      await openMenu();

      const glows = host.querySelectorAll<HTMLElement>('.stage .exit-glow');
      expect(glows.length).toBe(1);
      const { cell, offsetX, offsetY, exit } = START_MAZE_MAP;
      const [, px, py] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(glows[0].style.transform)!.map(Number);
      expect([px / cell - offsetX, py / cell - offsetY]).toEqual([exit.x, exit.y]);
    });

    it('removes the enemies and the exit light when the page goes', async () => {
      await openMenu();
      const stage = host.querySelector('.stage')!;
      fixture.destroy();
      expect(stage.querySelectorAll('.wanderer').length).toBe(0);
      expect(stage.querySelector('.exit-glow')).toBeNull();
    });
  });

  it('has the music button in the corner', async () => {
    await openMenu();
    expect(host.querySelector('app-sound-toggle .sound-toggle')).not.toBeNull();
  });
});
