import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MazeLayout } from '../../models/maze';
import { WANDERER_COUNT } from '../start-screen/wanderers';
import { levelName, MazeBrowserComponent, MazeChoice, mazeTitle } from './maze-browser.component';

const MAZES = [
  { id: 'catacomb-1', width: 3, height: 2 },
  { id: 'sunken-library', width: 2, height: 2 },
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

describe('MazeBrowserComponent', () => {
  let fixture: ComponentFixture<MazeBrowserComponent>;
  let http: HttpTestingController;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MazeBrowserComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MazeBrowserComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => http.verify());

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

    it('reports the maze and the difficulty picked, and closes', async () => {
      const chosen: MazeChoice[] = [];
      fixture.componentInstance.chosen.subscribe((c) => chosen.push(c));
      await pressPlay('catacomb-1');

      (popup()!.querySelector('[data-level="MEDIUM"]') as HTMLButtonElement).click();
      await settle();

      expect(chosen).toEqual([{ mazeId: 'catacomb-1', level: 'MEDIUM' }]);
      expect(popup()).toBeNull();
    });

    it('closes without choosing on ×, Escape or a click outside, giving the focus back to Play', async () => {
      const chosen: MazeChoice[] = [];
      fixture.componentInstance.chosen.subscribe((c) => chosen.push(c));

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

      expect(chosen).toEqual([]);
    });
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
