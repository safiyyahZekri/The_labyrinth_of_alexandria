import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GameState } from '../../models/game-state';
import { CREDITS, StartScreenComponent } from './start-screen.component';
import { NAME_KEY, PlayerNameService } from '../../services/player-name.service';
import { SOUND_KEY } from './start-music';
import { START_MAZE_MAP } from './start-maze-map';
import { WANDERER_COUNT } from './wanderers';

const MAZES = [
  { id: 'catacomb-1', width: 12, height: 10 },
  { id: 'sunken-library', width: 20, height: 15 },
];

const STARTED: GameState = {
  gameId: 'game-42',
  mazeId: 'catacomb-1',
  playerName: 'Adham',
  level: 'EASY',
  status: 'IN_PROGRESS',
  turn: 0,
  hero: { x: 1, y: 1 },
  lives: 3,
  enemies: [],
  gems: [],
  events: [],
  gemsCollected: 0,
  elapsedMillis: 0,
};

describe('StartScreenComponent', () => {
  let fixture: ComponentFixture<StartScreenComponent>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let host: HTMLElement;

  beforeEach(async () => {
    // Most tests are about a returning player; the name popup's own tests clear this first.
    localStorage.setItem(NAME_KEY, 'Adham');
    await TestBed.configureTestingModule({
      imports: [StartScreenComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(StartScreenComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(SOUND_KEY);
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

  /** Creates the page, answers the maze request like a server that is up, and opens the form. */
  async function open(mazes = MAZES): Promise<void> {
    await settle();
    http.expectOne('/api/mazes').flush(mazes);
    await settle();
    await click('.start-game');
  }

  /** Creates the page and answers the maze request, staying on the menu. */
  async function openMenu(): Promise<void> {
    await settle();
    http.expectOne('/api/mazes').flush(MAZES);
    await settle();
  }

  async function typeName(name: string): Promise<void> {
    const input = host.querySelector('input[name="playerName"]') as HTMLInputElement;
    input.value = name;
    input.dispatchEvent(new Event('input'));
    await settle();
  }

  function startButton(): HTMLButtonElement {
    return host.querySelector('button[type="submit"]') as HTMLButtonElement;
  }

  async function submit(): Promise<void> {
    (host.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await settle();
  }

  it('lists the mazes the server offers and selects the first one', async () => {
    await open();

    const options = Array.from(host.querySelectorAll('select option')) as HTMLOptionElement[];
    expect(options.map((o) => o.value)).toEqual(['catacomb-1', 'sunken-library']);
    expect(options[0].textContent).toContain('12 × 10');
    expect((host.querySelector('select') as HTMLSelectElement).value).toBe('catacomb-1');
  });

  it('offers the three levels, with EASY selected', async () => {
    await open();

    const radios = Array.from(host.querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
    expect(radios.map((r) => r.value)).toEqual(['EASY', 'MEDIUM', 'HARD']);
    expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
  });

  it('fills in the saved name and cannot start until the explorer has a name', async () => {
    await open();
    expect((host.querySelector('input[name="playerName"]') as HTMLInputElement).value).toBe('Adham');
    expect(startButton().disabled).toBe(false);

    await typeName('');
    expect(startButton().disabled).toBe(true);

    await typeName('   ');
    expect(startButton().disabled).toBe(true);

    await typeName('Adham');
    expect(startButton().disabled).toBe(false);
  });

  it('starts the chosen maze and level with the trimmed name, then opens the game page', async () => {
    await open();
    await typeName('  Adham ');
    (host.querySelector('select') as HTMLSelectElement).value = 'sunken-library';
    host.querySelector('select')!.dispatchEvent(new Event('change'));
    (host.querySelectorAll('input[type="radio"]')[2] as HTMLInputElement).dispatchEvent(
      new Event('change'),
    );
    await settle();

    await submit();

    const request = http.expectOne('/api/games');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      playerName: 'Adham',
      mazeId: 'sunken-library',
      level: 'HARD',
    });
    request.flush(
      { ...STARTED, mazeId: 'sunken-library', level: 'HARD' },
      { status: 201, statusText: 'Created' },
    );
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/game', 'game-42']);
  });

  it('shows that it is starting and blocks a second start while the server is answering', async () => {
    await open();
    await typeName('Adham');

    await submit();
    expect(startButton().disabled).toBe(true);
    expect(startButton().textContent).toContain('Entering');

    await submit();
    http.expectOne('/api/games').flush(STARTED, { status: 201, statusText: 'Created' });
  });

  it('shows the server message and lets the player try again when the start fails', async () => {
    await open();
    await typeName('Adham');
    await submit();

    http
      .expectOne('/api/games')
      .flush(
        { status: 400, error: 'Bad Request', message: "Unknown level 'EASY'" },
        { status: 400, statusText: 'Bad Request' },
      );
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain("Unknown level 'EASY'");
    expect(startButton().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says the server cannot be reached when there is no answer', async () => {
    await open();
    await typeName('Adham');
    await submit();

    http.expectOne('/api/games').error(new ProgressEvent('error'));
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain('could not be reached');
  });

  it('shows an error and a retry button when the maze list cannot be loaded', async () => {
    await settle();
    http.expectOne('/api/mazes').flush(null, { status: 500, statusText: 'Server Error' });
    await settle();
    await click('.start-game');

    expect(host.querySelector('.error')?.textContent).toContain('mazes could not be loaded');
    expect(host.querySelector('select')!.disabled).toBe(true);

    await click('.retry');
    http.expectOne('/api/mazes').flush(MAZES);
    await settle();

    expect(host.querySelector('.error')).toBeNull();
    expect(host.querySelectorAll('select option').length).toBe(2);
  });

  it('cannot start when the server has no mazes', async () => {
    await open([]);
    await typeName('Adham');

    expect(startButton().disabled).toBe(true);
  });

  describe('menu', () => {
    it('opens on the title and two buttons, Start Game and Credits, with no form yet', async () => {
      await openMenu();

      const buttons = Array.from(host.querySelectorAll('.menu .menu-btn')).map((b) => b.textContent?.trim());
      expect(buttons).toEqual(['Start Game', 'Credits']);
      expect(host.querySelector('form')).toBeNull();
      const lines = Array.from(host.querySelectorAll('.logo-text span')).map((s) => s.textContent?.trim());
      expect(lines.join(' ')).toBe('The Labyrinth of Alexandria');
    });

    it('hides the painted title from screen readers, since the app frame already has the heading', async () => {
      await openMenu();
      expect(host.querySelector('.logo')?.getAttribute('aria-hidden')).toBe('true');
      expect(host.querySelector('.backdrop')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('opens the form from Start Game and puts the cursor in the name box', async () => {
      await openMenu();
      await click('.start-game');

      expect(host.querySelector('form')).not.toBeNull();
      expect(host.querySelector('.menu')).toBeNull();
      expect(document.activeElement).toBe(host.querySelector('input[name="playerName"]'));
    });

    it('goes back from the form to the menu with Back or Escape, keeping what was typed', async () => {
      await open();
      await typeName('Adham');

      await click('form .back');
      expect(host.querySelector('form')).toBeNull();
      expect(document.activeElement).toBe(button('.start-game'));

      await click('.start-game');
      expect((host.querySelector('input[name="playerName"]') as HTMLInputElement).value).toBe('Adham');

      await pressEscape('form');
      expect(host.querySelector('.menu')).not.toBeNull();
    });

    it('does not start a game when Back is pressed', async () => {
      await open();
      await typeName('Adham');
      await click('form .back');

      http.expectNone('/api/games');
      expect(navigate).not.toHaveBeenCalled();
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
      for (const request of http.match('/api/mazes')) {
        request.flush(MAZES);
      }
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

      await click('.start-game');
      expect((host.querySelector('input[name="playerName"]') as HTMLInputElement).value).toBe('Jana');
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

    it('saves a name typed in the start form when the game starts', async () => {
      await open();
      await typeName(' Youssef ');
      await submit();

      expect(localStorage.getItem(NAME_KEY)).toBe('Youssef');
      http.expectOne('/api/games').flush(STARTED, { status: 201, statusText: 'Created' });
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

  describe('sound', () => {
    it('has music on by default and remembers turning it off and on', async () => {
      const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
      await openMenu();
      expect(button('.sound-toggle').getAttribute('aria-pressed')).toBe('true');

      await click('.sound-toggle');
      expect(button('.sound-toggle').getAttribute('aria-pressed')).toBe('false');
      expect(localStorage.getItem(SOUND_KEY)).toBe('off');

      await click('.sound-toggle');
      expect(button('.sound-toggle').getAttribute('aria-pressed')).toBe('true');
      expect(localStorage.getItem(SOUND_KEY)).toBe('on');
      expect(play).toHaveBeenCalled();
      play.mockRestore();
    });
  });
});
