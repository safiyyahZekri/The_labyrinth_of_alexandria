import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { GameState } from '../../models/game-state';
import { MazeLayout } from '../../models/maze';
import { GamePageComponent } from './game-page.component';

const LAYOUT: MazeLayout = {
  id: 'test-maze',
  width: 4,
  height: 3,
  cells: [
    ['WALL', 'WALL', 'WALL', 'WALL'],
    ['WALL', 'ENTRANCE', 'FLOOR', 'EXIT'],
    ['WALL', 'FLOOR', 'FLOOR', 'WALL'],
  ],
};

const START: GameState = {
  gameId: 'game-7',
  mazeId: 'test-maze',
  playerName: 'Adham',
  level: 'EASY',
  status: 'IN_PROGRESS',
  turn: 0,
  hero: { x: 1, y: 1 },
  lives: 3,
  enemies: [{ x: 2, y: 2 }],
  gems: [{ x: 1, y: 2 }],
  events: [],
  gemsCollected: 0,
  elapsedMillis: 0,
};

/** Stands in for the browser's Audio so the end screen makes no real sound in these tests. */
class SilentAudio {
  volume = 1;
  muted = false;
  play(): Promise<void> {
    return Promise.resolve();
  }
  pause(): void {}
}

describe('GamePageComponent', () => {
  let fixture: ComponentFixture<GamePageComponent>;
  let http: HttpTestingController;
  let host: HTMLElement;
  const originalAudio = globalThis.Audio;

  beforeEach(async () => {
    (globalThis as { Audio: unknown }).Audio = SilentAudio;
    await TestBed.configureTestingModule({
      imports: [GamePageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'game-7' }) } },
        },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(GamePageComponent);
    host = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    (globalThis as { Audio: unknown }).Audio = originalAudio;
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Creates the page and answers its two requests, like a server that is up. */
  async function open(state: GameState = START): Promise<void> {
    await settle();
    http.expectOne('/api/games/game-7').flush(state);
    http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
    await settle();
  }

  function pressKey(key: string): void {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
  }

  function heroAt(): string {
    const hero = host.querySelector('.entity.hero') as HTMLElement;
    return `${hero.getAttribute('data-x')},${hero.getAttribute('data-y')}`;
  }

  function moveRequest(): TestRequest {
    return http.expectOne('/api/games/game-7/move');
  }

  it('shows a loading message until the game and its maze have arrived', async () => {
    await settle();

    expect(host.textContent).toContain('Loading');
    expect(host.querySelector('app-maze-board')).toBeNull();

    http.expectOne('/api/games/game-7').flush(START);
    http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
    await settle();

    expect(host.querySelector('app-maze-board')).not.toBeNull();
  });

  it('draws the maze with the hero, the enemies and the gems of the game', async () => {
    await open();

    expect(host.querySelectorAll('.cell').length).toBe(12);
    expect(heroAt()).toBe('1,1');
    expect(host.querySelectorAll('.entity.enemy').length).toBe(1);
    expect(host.querySelectorAll('.entity.gem').length).toBe(1);
  });

  it('sends an arrow key to the server as a move and shows the state that comes back', async () => {
    await open();

    pressKey('ArrowRight');
    const request = moveRequest();
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ direction: 'RIGHT' });
    request.flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
    await settle();

    expect(heroAt()).toBe('2,1');
  });

  it('ignores further keys while a move is still being answered', async () => {
    await open();

    pressKey('ArrowRight');
    pressKey('ArrowDown');
    const request = moveRequest();
    request.flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
    await settle();

    pressKey('ArrowDown');
    http.expectOne('/api/games/game-7/move').flush({ ...START, turn: 2, hero: { x: 2, y: 2 } });
    await settle();

    expect(heroAt()).toBe('2,2');
  });

  it('tells the player a wall is in the way and keeps the hero where it is', async () => {
    await open();

    pressKey('ArrowUp');
    moveRequest().flush(
      { status: 400, error: 'Bad Request', message: 'Cannot move UP from Position[x=1, y=1]' },
      { status: 400, statusText: 'Bad Request' },
    );
    await settle();

    expect(host.querySelector('.notice')?.textContent).toContain('wall');
    expect(heroAt()).toBe('1,1');
  });

  it('clears the notice after a move that works and lets the player move again', async () => {
    await open();
    pressKey('ArrowUp');
    moveRequest().flush({ status: 400 }, { status: 400, statusText: 'Bad Request' });
    await settle();

    pressKey('ArrowRight');
    moveRequest().flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
    await settle();

    expect(host.querySelector('.notice')).toBeNull();
    expect(heroAt()).toBe('2,1');
  });

  it('stops accepting moves once the game is over', async () => {
    await open();
    pressKey('ArrowRight');
    moveRequest().flush({ ...START, status: 'WON', turn: 1, hero: { x: 2, y: 1 } });
    await settle();

    pressKey('ArrowRight');

    http.expectNone('/api/games/game-7/move');
  });

  it('does not offer moves in a game that is already over when the page opens', async () => {
    await open({ ...START, status: 'LOST' });

    pressKey('ArrowRight');

    http.expectNone('/api/games/game-7/move');
  });

  describe('end screen', () => {
    function endScreen(): HTMLElement | null {
      return host.querySelector('app-end-screen');
    }

    function endButton(label: string): HTMLButtonElement {
      const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('app-end-screen .btn'));
      return buttons.find((b) => b.textContent?.trim() === label)!;
    }

    it('is not shown while the game is being played', async () => {
      await open();

      expect(endScreen()).toBeNull();
    });

    it('appears with "You Won" when a move wins the game', async () => {
      await open();
      pressKey('ArrowRight');
      moveRequest().flush({ ...START, status: 'WON', turn: 1, hero: { x: 2, y: 1 } });
      await settle();

      expect(endScreen()?.querySelector('.message')?.textContent).toContain('Won');
    });

    it('appears with "You Lost" when a move loses the game', async () => {
      await open();
      pressKey('ArrowDown');
      moveRequest().flush({ ...START, status: 'LOST', turn: 1, lives: 0 });
      await settle();

      expect(endScreen()?.querySelector('.message')?.textContent).toContain('Lost');
    });

    it('is shown when the page opens on a game that is already over', async () => {
      await open({ ...START, status: 'LOST' });

      expect(endScreen()).not.toBeNull();
    });

    it('restarts the game on the server and goes away when Try again is clicked', async () => {
      await open({ ...START, status: 'LOST', turn: 5, hero: { x: 2, y: 2 } });

      endButton('Try again').click();
      const request = http.expectOne('/api/games/game-7/restart');
      expect(request.request.method).toBe('POST');
      request.flush(START);
      await settle();

      expect(endScreen()).toBeNull();
      expect(heroAt()).toBe('1,1');
    });

    it('stays up and explains when the restart fails', async () => {
      await open({ ...START, status: 'WON' });

      endButton('Restart').click();
      http
        .expectOne('/api/games/game-7/restart')
        .flush({ status: 500 }, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(endScreen()).not.toBeNull();
      expect(host.querySelector('.notice')?.textContent).toContain('could not be restarted');
    });

    it('goes back to the start screen when Quit is clicked', async () => {
      await open({ ...START, status: 'LOST' });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      endButton('Quit').click();

      expect(navigate).toHaveBeenCalledWith(['/']);
    });
  });

  it('explains when the game does not exist and offers the way back', async () => {
    await settle();
    http
      .expectOne('/api/games/game-7')
      .flush(
        { status: 404, error: 'Not Found', message: "No game with id 'game-7'" },
        { status: 404, statusText: 'Not Found' },
      );
    await settle();

    expect(host.querySelector('.error')?.textContent).toContain("No game with id 'game-7'");
    expect(host.querySelector('a')?.getAttribute('href')).toBe('/');
    expect(host.querySelector('app-maze-board')).toBeNull();
  });
});
