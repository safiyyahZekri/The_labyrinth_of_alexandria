import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { GameState } from '../../models/game-state';
import { Hud } from '../../models/hud';
import { MazeLayout } from '../../models/maze';
import { GameSoundsService } from '../../services/game-sounds.service';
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

const HUD: Hud = {
  lives: 3,
  position: { x: 1, y: 1 },
  turn: 0,
  bearingDegrees: 90,
  gemsCollected: 0,
  level: 'EASY',
};

describe('GamePageComponent', () => {
  let fixture: ComponentFixture<GamePageComponent>;
  let http: HttpTestingController;
  let host: HTMLElement;

  beforeEach(async () => {
    // The end screen plays a sound when it opens; tests use a silent stand-in for Audio.
    vi.stubGlobal(
      'Audio',
      class {
        volume = 1;
        muted = false;
        play(): Promise<void> {
          return Promise.resolve();
        }
        pause(): void {}
      },
    );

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
    vi.unstubAllGlobals();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Answers the GET /hud the page sends after every state it receives. */
  async function answerHud(hud: Hud = HUD): Promise<void> {
    http.expectOne('/api/games/game-7/hud').flush(hud);
    await settle();
  }

  /** Creates the page and answers its three requests, like a server that is up. */
  async function open(state: GameState = START): Promise<void> {
    await settle();
    http.expectOne('/api/games/game-7').flush(state);
    http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
    await settle();
    await answerHud();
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

  function hudButton(name: string): HTMLButtonElement | null {
    return host.querySelector<HTMLButtonElement>(`app-hud button.${name}`);
  }

  it('shows a loading message until the game and its maze have arrived', async () => {
    await settle();

    expect(host.textContent).toContain('Loading');
    expect(host.querySelector('app-maze-board')).toBeNull();

    http.expectOne('/api/games/game-7').flush(START);
    http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
    await settle();
    await answerHud();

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
    await answerHud();

    expect(heroAt()).toBe('2,1');
  });

  it('hands the events of every answer to the game sounds', async () => {
    const playFor = vi.spyOn(TestBed.inject(GameSoundsService), 'playFor');
    await open();

    pressKey('ArrowRight');
    const events: GameState['events'] = [
      { type: 'HeroMoved', turnNumber: 1, from: { x: 1, y: 1 }, to: { x: 2, y: 1 } },
    ];
    moveRequest().flush({ ...START, turn: 1, hero: { x: 2, y: 1 }, events });
    await settle();
    await answerHud();

    expect(playFor).toHaveBeenCalledWith(events);
  });

  it('ignores further keys while a move is still being answered', async () => {
    await open();

    pressKey('ArrowRight');
    pressKey('ArrowDown');
    const request = moveRequest();
    request.flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
    await settle();
    await answerHud();

    pressKey('ArrowDown');
    http.expectOne('/api/games/game-7/move').flush({ ...START, turn: 2, hero: { x: 2, y: 2 } });
    await settle();
    await answerHud();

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
    await answerHud();

    expect(host.querySelector('.notice')).toBeNull();
    expect(heroAt()).toBe('2,1');
  });

  it('stops accepting moves once the game is over', async () => {
    await open();
    pressKey('ArrowRight');
    moveRequest().flush({ ...START, status: 'WON', turn: 1, hero: { x: 2, y: 1 } });
    await settle();
    await answerHud();

    pressKey('ArrowRight');

    http.expectNone('/api/games/game-7/move');
    expect(host.querySelector('.play .status')?.textContent).toContain('WON');
  });

  it('does not offer moves in a game that is already over when the page opens', async () => {
    await open({ ...START, status: 'LOST' });

    pressKey('ArrowRight');

    http.expectNone('/api/games/game-7/move');
    expect(host.querySelector('.play .status')?.textContent).toContain('LOST');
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
  describe('HUD', () => {
    it('shows the HUD with the values from GET /hud once they arrive', async () => {
      await settle();
      http.expectOne('/api/games/game-7').flush(START);
      http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
      await settle();
      expect(host.querySelector('app-hud')).toBeNull();

      await answerHud({ ...HUD, lives: 2, gemsCollected: 1, level: 'HARD' });

      expect(host.querySelectorAll('app-hud .heart.full').length).toBe(2);
      expect(host.querySelector('app-hud .gems .value')?.textContent?.trim()).toBe('1');
      expect(host.querySelector('app-hud .position')?.textContent?.trim()).toBe('(1, 1)');
    });

    it('asks for fresh HUD values after every move', async () => {
      await open();
      pressKey('ArrowRight');
      moveRequest().flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
      await settle();

      await answerHud({ ...HUD, turn: 1, position: { x: 2, y: 1 } });

      expect(host.querySelector('app-hud .position')?.textContent?.trim()).toBe('(2, 1)');
    });

    it('does not ask for the HUD again after a move the server refused', async () => {
      await open();
      pressKey('ArrowUp');
      moveRequest().flush({ status: 400 }, { status: 400, statusText: 'Bad Request' });
      await settle();

      http.expectNone('/api/games/game-7/hud');
    });

    it('pauses the game with the Pause button and then blocks moves', async () => {
      await open();

      hudButton('pause')!.click();
      const request = http.expectOne('/api/games/game-7/pause');
      expect(request.request.method).toBe('POST');
      request.flush({ ...START, status: 'PAUSED', elapsedMillis: 4_000 });
      await settle();
      await answerHud();

      expect(hudButton('resume')).not.toBeNull();
      expect(host.querySelector('app-hud .time')?.textContent?.trim()).toBe('0:04');
      pressKey('ArrowRight');
      http.expectNone('/api/games/game-7/move');
    });

    it('resumes a paused game with the Resume button', async () => {
      await open({ ...START, status: 'PAUSED' });

      hudButton('resume')!.click();
      http.expectOne('/api/games/game-7/resume').flush(START);
      await settle();
      await answerHud();

      expect(hudButton('pause')).not.toBeNull();
    });

    it('restarts the game with the Restart button, even after it is lost', async () => {
      await open({ ...START, status: 'LOST', turn: 9, lives: 0 });

      hudButton('restart')!.click();
      http.expectOne('/api/games/game-7/restart').flush(START);
      await settle();
      await answerHud();

      expect(host.querySelector('.play .status')).toBeNull();
      expect(host.querySelector('.hint')?.textContent).toContain('arrow keys');
    });

    it('restarts at once even while a move is still on its way, and ignores that move\'s late answer', async () => {
      await open();
      pressKey('ArrowRight');
      const move = moveRequest(); // not answered yet

      hudButton('restart')!.click();
      http.expectOne('/api/games/game-7/restart').flush({ ...START, turn: 0 });
      await settle();
      await answerHud();
      // The move answers late: the restarted game stays.
      move.flush({ ...START, turn: 1, hero: { x: 2, y: 1 } });
      await settle();

      expect(host.querySelector('app-maze-board .entity.hero')?.getAttribute('data-x')).toBe('1');
      http.expectNone('/api/games/game-7/hud');
    });

    it('passes the events of the turn to the HUD, so a lost life makes it flash', async () => {
      await open();
      pressKey('ArrowRight');
      moveRequest().flush({
        ...START,
        turn: 1,
        lives: 2,
        events: [{ type: 'LifeLost', turnNumber: 1, cause: 'ENEMY', livesLeft: 2 }],
      });
      await settle();
      await answerHud({ ...HUD, lives: 2, turn: 1 });

      expect(host.querySelector('app-hud .hud-overlay')?.classList.contains('flash')).toBe(true);
    });

    it('toggles pause and resume with the P key', async () => {
      await open();

      pressKey('p');
      http.expectOne('/api/games/game-7/pause').flush({ ...START, status: 'PAUSED' });
      await settle();
      await answerHud();

      pressKey('P');
      http.expectOne('/api/games/game-7/resume').flush(START);
      await settle();
      await answerHud();
    });

    it('ignores P once the game is over, and has no key for Restart', async () => {
      await open({ ...START, status: 'WON' });

      pressKey('p');
      pressKey('r');

      http.expectNone('/api/games/game-7/pause');
      http.expectNone('/api/games/game-7/resume');
      http.expectNone('/api/games/game-7/restart');
    });

    it('sends only one request when Pause is clicked twice quickly', async () => {
      await open();

      hudButton('pause')!.click();
      hudButton('pause')!.click();

      http.expectOne('/api/games/game-7/pause').flush({ ...START, status: 'PAUSED' });
      await settle();
      await answerHud();
    });

    it('tells the player when pausing fails and keeps the game as it was', async () => {
      await open();

      hudButton('pause')!.click();
      http
        .expectOne('/api/games/game-7/pause')
        .flush(
          { status: 409, error: 'Conflict', message: 'Game is already over' },
          { status: 409, statusText: 'Conflict' },
        );
      await settle();

      expect(host.querySelector('.notice')?.textContent).toContain('Game is already over');
      expect(hudButton('pause')).not.toBeNull();
    });

    it('keeps the board playable when the HUD cannot be loaded', async () => {
      await settle();
      http.expectOne('/api/games/game-7').flush(START);
      http.expectOne('/api/mazes/test-maze').flush(LAYOUT);
      await settle();
      http
        .expectOne('/api/games/game-7/hud')
        .flush({ status: 500 }, { status: 500, statusText: 'Server Error' });
      await settle();

      expect(host.querySelector('app-hud')).toBeNull();
      expect(host.querySelector('app-maze-board')).not.toBeNull();
    });
  });
  describe('end screen', () => {
    const endScreen = () => host.querySelector('app-end-screen');
    const endButton = (label: string) =>
      Array.from(host.querySelectorAll<HTMLButtonElement>('app-end-screen .actions button')).find(
        (b) => b.textContent?.trim() === label,
      );

    it('is not shown while the game is being played or is paused', async () => {
      await open();
      expect(endScreen()).toBeNull();

      await settle();
      host.querySelector<HTMLButtonElement>('app-hud button.pause')!.click();
      http.expectOne('/api/games/game-7/pause').flush({ ...START, status: 'PAUSED' });
      await settle();
      await answerHud();
      expect(endScreen()).toBeNull();
    });

    it('opens with "Submitted!" when a move wins the game', async () => {
      await open();
      pressKey('ArrowRight');
      moveRequest().flush({ ...START, status: 'WON', turn: 1, hero: { x: 2, y: 1 } });
      await settle();
      await answerHud();

      expect(endScreen()).not.toBeNull();
      expect(host.querySelector('app-end-screen .message')?.textContent?.replace(/\s/g, '')).toBe('Submitted!');
    });

    it('opens with "Past Due" when the page opens on a lost game', async () => {
      await open({ ...START, status: 'LOST', lives: 0 });

      expect(host.querySelector('app-end-screen .message')?.textContent?.replace(/\s/g, '')).toBe('PastDue');
      expect(endButton('Try again')).toBeDefined();
    });

    it('replays his last run on the real maze, into the way his last life was lost', async () => {
      await open();
      pressKey('ArrowRight');
      moveRequest().flush({
        ...START,
        status: 'LOST',
        lives: 0,
        turn: 1,
        events: [{ type: 'LifeLost', turnNumber: 1, cause: 'WELL', livesLeft: 0 }],
      });
      await settle();
      await answerHud();

      expect(host.querySelector('app-end-screen .replay app-maze-board')).not.toBeNull();
      expect(host.querySelector('app-end-screen .replay .entity.hero')).not.toBeNull();
    });

    it('restarts the game from the end screen and closes it', async () => {
      await open({ ...START, status: 'LOST', lives: 0 });

      endButton('Try again')!.click();
      http.expectOne('/api/games/game-7/restart').flush(START);
      await settle();
      await answerHud();

      expect(endScreen()).toBeNull();
      expect(host.querySelector('.hint')?.textContent).toContain('arrow keys');
    });

    it('quits: deletes the game on the server, then goes back to the start screen', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await open({ ...START, status: 'WON' });

      endButton('Quit')!.click();
      const request = http.expectOne('/api/games/game-7');
      expect(request.request.method).toBe('DELETE');
      expect(navigate).not.toHaveBeenCalled();

      request.flush(null, { status: 204, statusText: 'No Content' });
      expect(navigate).toHaveBeenCalledWith('/');
    });

    it("quits from the HUD's Quit button once the player confirms", async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await open();

      hudButton('quit')!.click();
      await settle();
      http.expectNone('/api/games/game-7');
      hudButton('yes')!.click();
      const request = http.expectOne('/api/games/game-7');
      expect(request.request.method).toBe('DELETE');

      request.flush(null, { status: 204, statusText: 'No Content' });
      expect(navigate).toHaveBeenCalledWith('/');
    });

    it('still goes back to the start screen when the delete fails, and sends it only once', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await open({ ...START, status: 'LOST', lives: 0 });

      endButton('Quit')!.click();
      endButton('Quit')!.click();
      http
        .expectOne('/api/games/game-7')
        .flush({ status: 500 }, { status: 500, statusText: 'Server Error' });

      expect(navigate).toHaveBeenCalledWith('/');
    });
  });

  describe('leaving the page', () => {
    it('pauses a running game when the player leaves without Quit (the Back button)', async () => {
      await open();

      fixture.destroy();

      const request = http.expectOne('/api/games/game-7/pause');
      expect(request.request.method).toBe('POST');
      request.flush({ ...START, status: 'PAUSED' });
    });

    it('leaves a game that is already paused or over as it is', async () => {
      await open({ ...START, status: 'PAUSED' });
      fixture.destroy();
      http.expectNone('/api/games/game-7/pause');
    });

    it('does not pause a game the player just quit', async () => {
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      await open();
      hudButton('quit')!.click();
      await settle();
      hudButton('yes')!.click();
      http.expectOne('/api/games/game-7').flush(null, { status: 204, statusText: 'No Content' });

      fixture.destroy();

      http.expectNone('/api/games/game-7/pause');
    });
  });
});
