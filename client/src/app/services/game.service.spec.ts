import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ErrorResponse, GameState, Hud, MazeLayout, MazeSummary } from '../models';
import { GameService } from './game.service';

/**
 * Checks that every GameService method sends the right request (method, URL, body) and hands
 * back what the server answers. HttpTestingController replaces the network, so no server runs:
 * each test "answers" the request itself with flush().
 */
describe('GameService', () => {
  let service: GameService;
  let http: HttpTestingController;

  const state: GameState = {
    gameId: 'g-1',
    playerName: 'sal',
    level: 'EASY',
    status: 'IN_PROGRESS',
    turn: 0,
    hero: { x: 1, y: 1 },
    lives: 3,
    enemies: [{ x: 6, y: 5 }],
    gems: [],
    events: [],
    gemsCollected: 0,
    elapsedMillis: 0,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GameService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // Fails the test if a method sent a request the test did not expect.
    http.verify();
  });

  it('listMazes sends GET /api/mazes', () => {
    const mazes: MazeSummary[] = [{ id: 'catacomb-1', width: 12, height: 10 }];
    let result: MazeSummary[] | undefined;

    service.listMazes().subscribe((m) => (result = m));
    const req = http.expectOne('/api/mazes');
    req.flush(mazes);

    expect(req.request.method).toBe('GET');
    expect(result).toEqual(mazes);
  });

  it('getMaze sends GET /api/mazes/{id}', () => {
    const layout: MazeLayout = { id: 'catacomb-3', width: 3, height: 1, rows: ['S.E'] };
    let result: MazeLayout | undefined;

    service.getMaze('catacomb-3').subscribe((m) => (result = m));
    const req = http.expectOne('/api/mazes/catacomb-3');
    req.flush(layout);

    expect(req.request.method).toBe('GET');
    expect(result).toEqual(layout);
  });

  it('startGame posts the request body to /api/games', () => {
    let result: GameState | undefined;

    service.startGame({ playerName: 'sal', mazeId: 'catacomb-1', level: 'EASY', seed: 7 })
      .subscribe((s) => (result = s));
    const req = http.expectOne('/api/games');
    req.flush(state, { status: 201, statusText: 'Created' });

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ playerName: 'sal', mazeId: 'catacomb-1', level: 'EASY', seed: 7 });
    expect(result).toEqual(state);
  });

  it('getGame sends GET /api/games/{id}', () => {
    service.getGame('g-1').subscribe();
    const req = http.expectOne('/api/games/g-1');
    req.flush(state);

    expect(req.request.method).toBe('GET');
  });

  it('move posts {direction} to /api/games/{id}/move and returns the events of the turn', () => {
    const after: GameState = {
      ...state,
      turn: 1,
      hero: { x: 2, y: 1 },
      events: [{ type: 'HeroMoved', turnNumber: 1, from: { x: 1, y: 1 }, to: { x: 2, y: 1 } }],
    };
    let result: GameState | undefined;

    service.move('g-1', 'RIGHT').subscribe((s) => (result = s));
    const req = http.expectOne('/api/games/g-1/move');
    req.flush(after);

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ direction: 'RIGHT' });
    expect(result?.events[0].type).toBe('HeroMoved');
  });

  it('getHud sends GET /api/games/{id}/hud', () => {
    const hud: Hud = { lives: 3, position: { x: 1, y: 1 }, turn: 0, bearingDegrees: 135, gemsCollected: 0, level: 'EASY' };
    let result: Hud | undefined;

    service.getHud('g-1').subscribe((h) => (result = h));
    const req = http.expectOne('/api/games/g-1/hud');
    req.flush(hud);

    expect(req.request.method).toBe('GET');
    expect(result).toEqual(hud);
  });

  it('restart, pause and resume post to their own endpoint without a body', () => {
    service.restart('g-1').subscribe();
    service.pause('g-1').subscribe();
    service.resume('g-1').subscribe();

    for (const action of ['restart', 'pause', 'resume']) {
      const req = http.expectOne(`/api/games/g-1/${action}`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBeNull();
      req.flush(state);
    }
  });

  it('deleteGame sends DELETE /api/games/{id}', () => {
    let done = false;

    service.deleteGame('g-1').subscribe({ complete: () => (done = true) });
    const req = http.expectOne('/api/games/g-1');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(req.request.method).toBe('DELETE');
    expect(done).toBe(true);
  });

  it('puts ids safely into the URL', () => {
    service.getGame('a/b c').subscribe();

    http.expectOne('/api/games/a%2Fb%20c').flush(state);
  });

  it('passes the server error body on to the caller', () => {
    const body: ErrorResponse = { status: 400, error: 'Bad Request', message: 'Cannot move UP: it is a wall' };
    let error: HttpErrorResponse | undefined;

    service.move('g-1', 'UP').subscribe({ error: (e: HttpErrorResponse) => (error = e) });
    http.expectOne('/api/games/g-1/move').flush(body, { status: 400, statusText: 'Bad Request' });

    expect(error?.status).toBe(400);
    expect((error?.error as ErrorResponse).message).toBe('Cannot move UP: it is a wall');
  });
});
