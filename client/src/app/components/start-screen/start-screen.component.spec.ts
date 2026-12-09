import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { NAME_KEY, PlayerNameService } from '../../services/player-name.service';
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
    it('opens on the title and two buttons, Start Game and Credits', async () => {
      await openMenu();

      const buttons = Array.from(host.querySelectorAll('.menu .menu-btn')).map((b) => b.textContent?.trim());
      expect(buttons).toEqual(['Start Game', 'Credits']);
      const lines = Array.from(host.querySelectorAll('.logo-text span')).map((s) => s.textContent?.trim());
      expect(lines.join(' ')).toBe('The Labyrinth of Alexandria');
    });

    it('hides the painted title from screen readers, since the app frame already has the heading', async () => {
      await openMenu();
      expect(host.querySelector('.logo')?.getAttribute('aria-hidden')).toBe('true');
      expect(host.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('opens the maze browser from Start Game', async () => {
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
    it('puts the placeholder enemies on floor cells of the background maze', async () => {
      await openMenu();

      const enemies = Array.from(host.querySelectorAll<HTMLElement>('.stage .wanderer'));
      expect(enemies.length).toBe(WANDERER_COUNT);
      const { cell, offsetX, offsetY, rows } = START_MAZE_MAP;
      for (const enemy of enemies) {
        const [, px, py] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(enemy.style.transform)!.map(Number);
        expect(rows[Math.round(py / cell - offsetY)][Math.round(px / cell - offsetX)]).toBe('.');
      }
    });

    it('removes the enemies when the page goes', async () => {
      await openMenu();
      const stage = host.querySelector('.stage')!;
      fixture.destroy();
      expect(stage.querySelectorAll('.wanderer').length).toBe(0);
    });
  });

  it('has the music button in the corner', async () => {
    await openMenu();
    expect(host.querySelector('app-sound-toggle .sound-toggle')).not.toBeNull();
  });
});
