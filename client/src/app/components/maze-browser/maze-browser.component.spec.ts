import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GameState } from '../../models/game-state';
import { MazeLayout } from '../../models/maze';
import { NAME_KEY } from '../../services/player-name.service';
import { WANDERER_COUNT } from '../start-screen/wanderers';
import { levelName, MazeBrowserComponent, mazeTitle } from './maze-browser.component';

const MAZES = [
  { id: 'catacomb-1', width: 3, height: 2, pathDifficulty: 25 },
  { id: 'sunken-library', width: 2, height: 2, pathDifficulty: 40 },
];

const LAYOUTS: Record<string, MazeLayout> = {
  'catacomb-1': {
    id: 'catacomb-1',
    width: 3,
    height: 2,
    cells: [
      ['WALL', 'ENTRANCE', 'WALL'],
      ['FLOOR', 'FLOOR', 'EXIT'],
    ],
  },
  'sunken-library': {
    id: 'sunken-library',
    width: 2,
    height: 2,
    cells: [
      ['ENTRANCE', 'FLOOR'],
      ['WELL', 'EXIT'],
    ],
  },
};

const STARTED: GameState = {
  gameId: 'game-42',
  mazeId: 'catacomb-1',
  playerName: 'Adham',
  level: 'MEDIUM',
  status: 'IN_PROGRESS',
  turn: 0,
  hero: { x: 1, y: 0 },
  lives: 3,
  enemies: [],
  gems: [],
  events: [],
  gemsCollected: 0,
  elapsedMillis: 0,
};

describe('MazeBrowserComponent', () => {
  let fixture: ComponentFixture<MazeBrowserComponent>;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;
  let host: HTMLElement;

  beforeEach(async () => {
    // The start screen has asked for the name already (see 'without a saved name' for the other case).
    localStorage.setItem(NAME_KEY, 'Adham');
    await TestBed.configureTestingModule({
      imports: [MazeBrowserComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(MazeBrowserComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(NAME_KEY);
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Answers the maze list, leaving the layout requests open. */
  async function listMazes(): Promise<void> {
    await settle();
    http.expectOne('/api/mazes').flush(MAZES);
    await settle();
  }

  /** Answers every layout request with its layout. */
  async function loadAll(): Promise<void> {
    await listMazes();
    for (const maze of MAZES) {
      http.expectOne(`/api/mazes/${maze.id}`).flush(LAYOUTS[maze.id]);
    }
    await settle();
  }

  function card(id: string): HTMLElement {
    return host.querySelector(`.card[data-maze="${id}"]`) as HTMLElement;
  }

  it('says it is loading until the maze list arrives', async () => {
    await settle();
    expect(host.querySelector('.status')?.textContent).toContain('Loading');
    http.expectOne('/api/mazes').flush(MAZES);
    await settle();
    expect(host.querySelector('.status')).toBeNull();
    http.match(() => true).forEach((r) => r.flush(LAYOUTS[r.request.url.split('/').pop()!]));
  });

  it('shows one card per maze, in the server order, with its name and size', async () => {
    await loadAll();

    const names = Array.from(host.querySelectorAll('.card .name')).map((n) => n.textContent?.trim());
    expect(names).toEqual(['Catacomb 1', 'Sunken Library']);
    expect(card('catacomb-1').querySelector('.size')?.textContent).toContain('3 × 2');
  });

  it('asks for every layout at once and draws each maze whole', async () => {
    await listMazes();

    // Both layouts are requested before either has arrived.
    const requests = MAZES.map((m) => http.expectOne(`/api/mazes/${m.id}`));
    expect(card('catacomb-1').querySelector('app-maze-preview')).toBeNull();
    expect(card('catacomb-1').textContent).toContain('Loading');

    requests.forEach((r, i) => r.flush(LAYOUTS[MAZES[i].id]));
    await settle();

    expect(card('catacomb-1').querySelectorAll('app-maze-preview .cell').length).toBe(6);
    expect(card('sunken-library').querySelectorAll('app-maze-preview .cell').length).toBe(4);
  });

  it('hides each layout under fog until the player clicks to preview it', async () => {
    await loadAll();

    const fog = () => card('catacomb-1').querySelector('.fog') as HTMLButtonElement;
    expect(fog().classList).not.toContain('lifted');
    expect(fog().textContent?.trim()).toBe('Preview');

    fog().click();
    await settle();
    expect(fog().classList).toContain('lifted');
    expect(fog().getAttribute('aria-pressed')).toBe('true');
    expect(fog().textContent?.trim()).toBe('Hide');
    // Only the clicked card is revealed.
    expect(card('sunken-library').querySelector('.fog')?.classList).not.toContain('lifted');

    fog().click();
    await settle();
    expect(fog().classList).not.toContain('lifted');
  });

  it('shows a failed layout on its own card, with a retry, and keeps the others', async () => {
    await listMazes();
    http
      .expectOne('/api/mazes/catacomb-1')
      .flush({ message: 'Maze not found: catacomb-1' }, { status: 404, statusText: 'Not Found' });
    http.expectOne('/api/mazes/sunken-library').flush(LAYOUTS['sunken-library']);
    await settle();

    expect(card('catacomb-1').querySelector('.error')?.textContent).toContain('Maze not found: catacomb-1');
    expect(card('sunken-library').querySelector('app-maze-preview')).not.toBeNull();

    (card('catacomb-1').querySelector('.retry') as HTMLButtonElement).click();
    await settle();
    http.expectOne('/api/mazes/catacomb-1').flush(LAYOUTS['catacomb-1']);
    await settle();

    expect(card('catacomb-1').querySelector('.error')).toBeNull();
    expect(card('catacomb-1').querySelector('app-maze-preview')).not.toBeNull();
  });

  it('shows an error and a retry when the maze list cannot be loaded', async () => {
    await settle();
    http.expectOne('/api/mazes').flush(null, { status: 0, statusText: 'Unknown Error' });
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain('The server could not be reached');
    (host.querySelector('.retry') as HTMLButtonElement).click();
    await settle();
    http.expectOne('/api/mazes').flush([]);
    await settle();

    expect(host.querySelector('.error')).toBeNull();
    expect(host.querySelector('.status')?.textContent).toContain('no mazes');
  });

  it('has a link back to the start screen', async () => {
    await loadAll();
    expect(host.querySelector('a.back')?.getAttribute('href')).toBe('/');
  });

  it('has the start screen enemies wandering the maze behind the glass, until the page goes', async () => {
    await loadAll();
    const stage = host.querySelector('.backdrop .stage')!;
    expect(stage.querySelectorAll('.wanderer').length).toBe(WANDERER_COUNT);

    fixture.destroy();
    expect(stage.querySelectorAll('.wanderer').length).toBe(0);
  });

  describe('difficulty popup', () => {
    async function pressPlay(id: string): Promise<void> {
      await loadAll();
      (card(id).querySelector('.play') as HTMLButtonElement).click();
      await settle();
    }

    function popup(): HTMLElement | null {
      return host.querySelector('.difficulty');
    }

    it('opens over the page when Play is pressed, offering Easy, Medium and Hard', async () => {
      await pressPlay('sunken-library');

      expect(popup()?.getAttribute('role')).toBe('dialog');
      expect(popup()?.querySelector('h3')?.textContent).toContain('Sunken Library');
      const levels = Array.from(popup()!.querySelectorAll('.level')).map((b) => b.textContent?.trim());
      expect(levels).toEqual(['Easy', 'Medium', 'Hard']);
      expect(document.activeElement).toBe(popup()!.querySelector('.level'));
      expect((host.querySelector('.cards') as HTMLElement).inert).toBe(true);
    });

    async function pickLevel(level: string): Promise<void> {
      (popup()!.querySelector(`[data-level="${level}"]`) as HTMLButtonElement).click();
      await settle();
    }

    it('starts the maze at the difficulty picked with the saved name, then opens the game page', async () => {
      await pressPlay('catacomb-1');
      await pickLevel('MEDIUM');

      const request = http.expectOne('/api/games');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ playerName: 'Adham', mazeId: 'catacomb-1', level: 'MEDIUM' });
      request.flush(STARTED, { status: 201, statusText: 'Created' });
      await settle();

      expect(navigate).toHaveBeenCalledWith(['/game', 'game-42']);
    });

    it('shows that it is starting, and blocks another pick or closing while the server answers', async () => {
      await pressPlay('catacomb-1');
      await pickLevel('EASY');

      expect(popup()?.querySelector('.hint')?.textContent).toContain('Entering');
      const levels = Array.from(popup()!.querySelectorAll<HTMLButtonElement>('.level'));
      expect(levels.every((b) => b.disabled)).toBe(true);
      (popup()!.querySelector('.close') as HTMLButtonElement).click();
      await settle();
      expect(popup()).not.toBeNull();

      http.expectOne('/api/games').flush(STARTED, { status: 201, statusText: 'Created' });
    });

    it('shows the server message in the popup and lets the player pick again when the start fails', async () => {
      await pressPlay('catacomb-1');
      await pickLevel('HARD');

      http
        .expectOne('/api/games')
        .flush({ message: 'Maze not found: catacomb-1' }, { status: 404, statusText: 'Not Found' });
      await settle();

      expect(popup()?.querySelector('.error')?.textContent).toContain('Maze not found: catacomb-1');
      expect((popup()!.querySelector('.level') as HTMLButtonElement).disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('closes without starting on ×, Escape or a click outside, giving the focus back to Play', async () => {
      await pressPlay('catacomb-1');
      (popup()!.querySelector('.close') as HTMLButtonElement).click();
      await settle();
      expect(popup()).toBeNull();
      expect(document.activeElement).toBe(card('catacomb-1').querySelector('.play'));
      expect((host.querySelector('.cards') as HTMLElement).inert).toBe(false);

      (card('catacomb-1').querySelector('.play') as HTMLButtonElement).click();
      await settle();
      popup()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(popup()).toBeNull();

      (card('catacomb-1').querySelector('.play') as HTMLButtonElement).click();
      await settle();
      (host.querySelector('.overlay') as HTMLElement).click();
      await settle();
      expect(popup()).toBeNull();

      http.expectNone('/api/games');
    });
  });
});

describe('MazeBrowserComponent without a saved name', () => {
  it('sends the player to the start screen, which asks for one, without loading anything', async () => {
    localStorage.removeItem(NAME_KEY);
    await TestBed.configureTestingModule({
      imports: [MazeBrowserComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(MazeBrowserComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(['/']);
    TestBed.inject(HttpTestingController).expectNone('/api/mazes');
  });
});

describe('levelName', () => {
  it('writes levels as words', () => {
    expect(levelName('EASY')).toBe('Easy');
    expect(levelName('MEDIUM')).toBe('Medium');
  });
});

describe('mazeTitle', () => {
  it('turns maze ids into titles', () => {
    expect(mazeTitle('sunken-library')).toBe('Sunken Library');
    expect(mazeTitle('catacomb-1')).toBe('Catacomb 1');
  });
});
