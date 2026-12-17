import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GameState } from '../models';
import { GameService } from './game.service';

describe('GameService', () => {
  let service: GameService;
  let http: HttpTestingController;

  const state: GameState = {
    gameId: 'g-1',
    mazeId: 'catacomb-1',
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

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('lists the mazes with GET /api/mazes', () => {
    const mazes = [{ id: 'catacomb-1', width: 12, height: 10, pathDifficulty: 25 }];
    let result: unknown;

    service.listMazes().subscribe((m) => (result = m));
    const request = http.expectOne('/api/mazes');
    expect(request.request.method).toBe('GET');
    request.flush(mazes);

    expect(result).toEqual(mazes);
  });

  it('reads one maze layout with GET /api/mazes/{id}', () => {
    const layout = { id: 'catacomb-1', width: 8, height: 8, cells: [] };
    let result: unknown;

    service.getMazeLayout('catacomb-1').subscribe((l) => (result = l));
    const request = http.expectOne('/api/mazes/catacomb-1');
    expect(request.request.method).toBe('GET');
    request.flush(layout);

    expect(result).toEqual(layout);
  });

  it('escapes a maze id that is not safe to put in a path', () => {
    service.getMazeLayout('a b/c').subscribe();

    http.expectOne('/api/mazes/a%20b%2Fc').flush({});
  });

  it('starts a game with POST /api/games and the request as the body', () => {
    const body = { playerName: 'Adham', mazeId: 'catacomb-1', level: 'EASY' };

    service.startGame(body).subscribe();
    const request = http.expectOne('/api/games');

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({});
  });

  it('reads a game with GET /api/games/{id}', () => {
    service.getGame('game-1').subscribe();

    const request = http.expectOne('/api/games/game-1');
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('plays a turn with POST /api/games/{id}/move and the direction as the body', () => {
    service.move('game-1', 'LEFT').subscribe();

    const request = http.expectOne('/api/games/game-1/move');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ direction: 'LEFT' });
    request.flush({});
  });

  it('passes a server error on to the caller', () => {
    let status = 0;

    service.move('game-1', 'UP').subscribe({ error: (e) => (status = e.status) });
    http.expectOne('/api/games/game-1/move').flush({}, { status: 400, statusText: 'Bad Request' });

    expect(status).toBe(400);
  });
});
