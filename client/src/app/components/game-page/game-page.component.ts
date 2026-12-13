import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Observable } from 'rxjs';
import { Direction } from '../../models/direction';
import { LifeLost } from '../../models/game-event';
import { GameState } from '../../models/game-state';
import { Hud } from '../../models/hud';
import { MazeLayout } from '../../models/maze';
import { LifeLossCause, Position } from '../../models/position';
import { GameService } from '../../services/game.service';
import { GameSoundsService } from '../../services/game-sounds.service';
import { EndOutcome, EndScreenComponent } from '../end-screen/end-screen.component';
import { HudComponent } from '../hud/hud.component';
import { MazeBoardComponent } from '../maze-board/maze-board.component';
import { nextTrail } from './hero-trail';

/**
 * The page of one running game. It loads the game and its maze, shows them on the board, and sends
 * every move the player asks for to the server. The server alone decides what a move does; the page
 * only shows the state it gets back.
 *
 * It also hosts the HUD: after every answer it fetches the HUD values (GET /hud, which carries the
 * compass bearing only the server can work out), and it turns the HUD's Pause / Resume / Restart
 * clicks, and the P key, into calls to the server.
 *
 * When the server says the game is WON or LOST, the end screen opens over everything. Its Restart
 * plays the same maze again (like the HUD's Restart); its Quit, like the HUD's Quit, deletes the
 * game on the server and goes back to the start screen.
 *
 * A player who leaves the page another way (the browser's Back button, for example) leaves the
 * game on the server, so the page pauses it on the way out: its clock stops, and Forward comes
 * back to a paused game that Resume continues.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EndScreenComponent, HudComponent, MazeBoardComponent, RouterLink],
  selector: 'app-game-page',
  styleUrl: './game-page.component.css',
  templateUrl: './game-page.component.html',
  host: { '(window:keydown)': 'onKeyDown($event)' },
})
export class GamePageComponent {
  private readonly gameService = inject(GameService);
  private readonly sounds = inject(GameSoundsService);
  private readonly router = inject(Router);
  private readonly gameId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly state = signal<GameState | null>(null);
  protected readonly layout = signal<MazeLayout | null>(null);
  /** What the HUD shows; null until the first GET /hud has been answered. */
  protected readonly hud = signal<Hud | null>(null);

  /** True while a request that changes the game (move, pause, resume, restart) is on its way. */
  protected readonly moving = signal(false);

  /** Why the game could not be loaded; the page cannot continue then. */
  protected readonly loadError = signal<string | null>(null);

  /** A note about the last move, such as a wall in the way; cleared by the next move that works. */
  protected readonly notice = signal<string | null>(null);

  /**
   * Lives lost in this game, for the end screen. Counted from the LifeLost events of each move,
   * because the server sends only the last turn's events; it starts again from 0 on restart.
   */
  protected readonly timesDied = signal(0);

  /** What took the hero's last life (a well or an enemy); the loss scene shows him dying that way. */
  protected readonly lastDeath = signal<LifeLossCause>('ENEMY');

  /** His last cells in the life he is on (hero-trail.ts): the end screen replays how the game ended. */
  protected readonly trail = signal<Position[]>([]);

  /** How the game ended, which opens the end screen; null while it is still being played. */
  protected readonly outcome = computed<EndOutcome | null>(() => {
    const status = this.state()?.status;
    return status === 'WON' || status === 'LOST' ? status : null;
  });

  /** True once Quit was clicked, so a second click does not send a second DELETE. */
  private leaving = false;

  /** Moves are accepted while the game runs and no earlier move is still being answered. */
  protected readonly canMove = computed(
    () => this.state()?.status === 'IN_PROGRESS' && !this.moving(),
  );

  constructor() {
    this.gameService
      .getGame(this.gameId)
      .pipe(
        switchMap((state) =>
          this.gameService.getMazeLayout(state.mazeId).pipe(map((layout) => ({ state, layout }))),
        ),
      )
      .subscribe({
        next: ({ state, layout }) => {
          this.trail.set([state.hero]);
          this.state.set(state);
          this.layout.set(layout);
          this.refreshHud();
        },
        error: (e: unknown) => this.loadError.set(describe(e, 'The game could not be loaded.')),
      });
    // The dungeon ambience plays while the game is played or paused, not on the end screen.
    effect(() => {
      const status = this.state()?.status;
      if (status === 'IN_PROGRESS' || status === 'PAUSED') {
        this.sounds.playAmbience();
      } else {
        this.sounds.stopAmbience();
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.sounds.stopAmbience();
      this.pauseOnLeave();
    });
  }

  /** Sends a move to the server and shows the state that comes back. */
  protected onMove(direction: Direction): void {
    if (!this.canMove()) {
      return;
    }
    this.send(this.gameService.move(this.gameId, direction), moveNotice);
  }

  /**
   * Leaving the page without Quit: pause a running game, so its clock stops while nobody plays.
   * Nothing is shown any more, so a failure is ignored; the game is just left running.
   */
  private pauseOnLeave(): void {
    if (!this.leaving && this.state()?.status === 'IN_PROGRESS') {
      this.gameService.pause(this.gameId).subscribe({ error: () => undefined });
    }
  }

  /** The HUD's Pause button: the server stops the game and its clock. */
  protected onPause(): void {
    if (this.state()?.status === 'IN_PROGRESS') {
      this.send(this.gameService.pause(this.gameId), (e) => describe(e, 'The game could not be paused.'));
    }
  }

  /** The HUD's Resume button: the server lets the game and its clock run again. */
  protected onResume(): void {
    if (this.state()?.status === 'PAUSED') {
      this.send(this.gameService.resume(this.gameId), (e) => describe(e, 'The game could not be resumed.'));
    }
  }

  /** The HUD's Restart button: the same maze, level and seed from turn 0, in any status. */
  protected onRestart(): void {
    this.send(
      this.gameService.restart(this.gameId),
      (e) => describe(e, 'The game could not be restarted.'),
      () => {
        // A new game: no lives lost yet.
        this.timesDied.set(0);
        this.lastDeath.set('ENEMY');
      },
      true,
    );
  }

  /**
   * Quit, from the end screen or the HUD: the server forgets the game, and the player goes back
   * to the start screen. If the delete fails (for example the server is down), the player still leaves: they
   * asked to quit, and a game left on the server does no harm.
   */
  protected onQuit(): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    const leave = () => void this.router.navigateByUrl('/');
    this.gameService.deleteGame(this.gameId).subscribe({ next: leave, error: leave });
  }

  /**
   * P pauses a running game and resumes a paused one. Restart has no key on purpose: one wrong
   * key press must not throw a game away. Arrow keys are left to the board.
   */
  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'p' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const status = this.state()?.status;
    if (status === 'IN_PROGRESS') {
      event.preventDefault();
      this.onPause();
    } else if (status === 'PAUSED') {
      event.preventDefault();
      this.onResume();
    }
  }

  /**
   * Sends one request that changes the game, at most one at a time. On success the new state is
   * shown, the turn's sound plays (a footstep, a teleport or a fall into a well), and the HUD is
   * refreshed (`done`, if given, runs first); on failure the state stays and the player gets a notice.
   *
   * A restart (`always`) goes even while another request is on its way, so it answers at once,
   * however fast the player moves or clicks; only the answer to the newest request is shown, so a
   * move answered late cannot undo it.
   */
  private send(
    request: Observable<GameState>,
    explain: (error: unknown) => string,
    done?: () => void,
    always = false,
  ): void {
    if (this.moving() && !always) {
      return;
    }
    const sent = ++this.requestsSent;
    this.moving.set(true);
    request.subscribe({
      next: (state) => {
        if (sent !== this.requestsSent) {
          return; // a newer request was sent since: its answer counts
        }
        done?.();
        const livesLost = state.events.filter((event): event is LifeLost => event.type === 'LifeLost');
        this.timesDied.update((count) => count + livesLost.length);
        const last = livesLost.at(-1);
        if (last) {
          this.lastDeath.set(last.cause);
        }
        this.trail.update((trail) => nextTrail(trail, state));
        this.state.set(state);
        this.sounds.playFor(state.events);
        this.notice.set(null);
        this.moving.set(false);
        this.refreshHud();
      },
      error: (e: unknown) => {
        if (sent !== this.requestsSent) {
          return;
        }
        this.notice.set(explain(e));
        this.moving.set(false);
      },
    });
  }

  /** How many requests that change the game have been sent; the newest one's answer is shown. */
  private requestsSent = 0;
  /** The same for the HUD values, so a late answer does not show old values. */
  private hudRequestsSent = 0;

  /** Asks the server for the HUD values. If that fails, the HUD keeps its last values. */
  private refreshHud(): void {
    const sent = ++this.hudRequestsSent;
    this.gameService.getHud(this.gameId).subscribe({
      next: (hud) => {
        if (sent === this.hudRequestsSent) {
          this.hud.set(hud);
        }
      },
      error: () => {
        // The board and the state are still right; the HUD catches up with the next answer.
      },
    });
  }
}

/** What to tell the player when a move was refused. */
function moveNotice(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 400) {
    return 'A wall blocks the way.';
  }
  return describe(error, 'The move could not be played.');
}

/** The server's own message when it sent one, otherwise the given fallback. */
function describe(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return 'The server could not be reached. Is it running?';
    }
    const message: unknown = error.error?.message;
    if (typeof message === 'string' && message !== '') {
      return message;
    }
  }
  return fallback;
}
