import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  GameState,
  Hud,
  MoveRequest,
  StartGameRequest,
} from '../models';
import { MazeLayout , MazeSummary } from '../models/maze';
import { Direction } from '../models/direction';

/**
 * The only class in the client that talks to the server, just as GameFacade is the only entry
 * point on the server. Components ask this service for data and never use HttpClient themselves.
 *
 * Every method sends one HTTP request and returns an Observable. Nothing is sent until a
 * component subscribes. On an error (400, 404, 409, ...) the Observable fails with an
 * HttpErrorResponse whose `error` field is the server's ErrorResponse; showing it to the player
 * is the components' job.
 */
@Injectable({ providedIn: 'root' })
export class GameService {
  /** Every request goes to /api/...; in development, proxy.conf.json forwards it to the server. */
  private readonly baseUrl = '/api';

  private readonly http = inject(HttpClient);

  /**
   * The mazes the player can choose from.
   *
   * @returns GET /api/mazes
   */
  listMazes(): Observable<MazeSummary[]> {
    return this.http.get<MazeSummary[]>(`${this.baseUrl}/mazes`);
  }

  /**
   * The full layout of one maze, to draw the board. Fetch it once per game.
   *
   * @param mazeId the maze's id, as listMazes returns it
   * @returns GET /api/mazes/{mazeId}; fails with 404 for an unknown maze
   */
  getMazeLayout(mazeId: string): Observable<MazeLayout> {
    return this.http.get<MazeLayout>(`${this.baseUrl}/mazes/${encodeURIComponent(mazeId)}`);
  }

  /**
   * Starts a new game.
   *
   * @param request the player's name, the maze, the level and an optional seed
   * @returns POST /api/games (201); fails with 400 for a missing value or an unknown level,
   *          404 for an unknown maze
   */
  startGame(request: StartGameRequest): Observable<GameState> {
    return this.http.post<GameState>(`${this.baseUrl}/games`, request);
  }

  /**
   * The current state of a game, for example after reloading the page.
   *
   * @param gameId the game's id
   * @returns GET /api/games/{gameId}; fails with 404 for an unknown game
   */
  getGame(gameId: string): Observable<GameState> {
    return this.http.get<GameState>(this.gameUrl(gameId));
  }

  /**
   * Plays one turn.
   *
   * @param gameId    the game's id
   * @param direction where the hero steps
   * @returns POST /api/games/{gameId}/move with the new state and the turn's events; fails with
   *          400 for a wall, 409 if the game is over or paused, 404 for an unknown game
   */
  move(gameId: string, direction: Direction): Observable<GameState> {
    const body: MoveRequest = { direction };
    return this.http.post<GameState>(`${this.gameUrl(gameId)}/move`, body);
  }

  /**
   * The heads-up display values.
   *
   * @param gameId the game's id
   * @returns GET /api/games/{gameId}/hud; fails with 404 for an unknown game
   */
  getHud(gameId: string): Observable<Hud> {
    return this.http.get<Hud>(`${this.gameUrl(gameId)}/hud`);
  }

  /**
   * Starts the same game again: same maze, level and seed, same id.
   *
   * @param gameId the game's id
   * @returns POST /api/games/{gameId}/restart
   */
  restart(gameId: string): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(gameId)}/restart`, null);
  }

  /**
   * Pauses the game; moves are rejected (409) until it is resumed.
   *
   * @param gameId the game's id
   * @returns POST /api/games/{gameId}/pause
   */
  pause(gameId: string): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(gameId)}/pause`, null);
  }

  /**
   * Resumes a paused game.
   *
   * @param gameId the game's id
   * @returns POST /api/games/{gameId}/resume
   */
  resume(gameId: string): Observable<GameState> {
    return this.http.post<GameState>(`${this.gameUrl(gameId)}/resume`, null);
  }

  /**
   * Quits the game; the server forgets it.
   *
   * @param gameId the game's id
   * @returns DELETE /api/games/{gameId} (204, no body); fails with 404 for an unknown game
   */
  deleteGame(gameId: string): Observable<void> {
    return this.http.delete<void>(this.gameUrl(gameId));
  }

  /** /api/games/{gameId}, with the id made safe for a URL. */
  private gameUrl(gameId: string): string {
    return `${this.baseUrl}/games/${encodeURIComponent(gameId)}`;
  }
}
