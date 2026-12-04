import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

/**
 * The only class in the client that talks to the server, just as GameFacade is the only entry
 * point on the server. Components ask this service for data and never use HttpClient themselves.
 *
 * The methods (listMazes, startGame, move, ...) are added next, together with the typed models.
 */
@Injectable({ providedIn: 'root' })
export class GameService {
  /** Every request goes to /api/...; in development, proxy.conf.json forwards it to the server. */
  protected readonly baseUrl = '/api';

  protected readonly http = inject(HttpClient);
}
