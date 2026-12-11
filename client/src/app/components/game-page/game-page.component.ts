import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Direction } from '../../models/direction';
import { LifeLost } from '../../models/game-event';
import { GameState } from '../../models/game-state';
import { MazeLayout } from '../../models/maze';
import { LifeLossCause } from '../../models/position';
import { GameService } from '../../services/game.service';
import { EndOutcome, EndScreenComponent } from '../end-screen/end-screen.component';
import { MazeBoardComponent } from '../maze-board/maze-board.component';

/**
 * The page of one running game. It loads the game and its maze, shows them on the board, and sends
 * every move the player asks for to the server. The server alone decides what a move does; the page
 * only shows the state it gets back.
 *
 * When the game is won or lost, the end screen covers the page: Restart plays the same maze again,
 * Quit goes back to the start screen. The HUD and the pause/resume/restart buttons are added to this
 * page by their own components.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EndScreenComponent, MazeBoardComponent, RouterLink],
  selector: 'app-game-page',
  styleUrl: './game-page.component.css',
  templateUrl: './game-page.component.html',
})
export class GamePageComponent {
  private readonly gameService = inject(GameService);
  private readonly router = inject(Router);
  private readonly gameId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly state = signal<GameState | null>(null);
  protected readonly layout = signal<MazeLayout | null>(null);

  /** True while a move is on its way to the server and back. */
  protected readonly moving = signal(false);

  /** Why the game could not be loaded; the page cannot continue then. */
  protected readonly loadError = signal<string | null>(null);

  /** A note about the last move, such as a wall in the way; cleared by the next move that works. */
  protected readonly notice = signal<string | null>(null);

  /**
   * Lives lost in this game, for the win screen. Counted from the LifeLost events of each move,
   * because the server sends only the last turn's events; it starts again from 0 on restart.
   */
  protected readonly timesDied = signal(0);

  /** What took the hero's last life (a well or an enemy); the loss screen shows him dying that way. */
  protected readonly lastDeath = signal<LifeLossCause>('ENEMY');

  /** Moves are accepted while the game runs and no earlier move is still being answered. */
  protected readonly canMove = computed(
    () => this.state()?.status === 'IN_PROGRESS' && !this.moving(),
  );

  /** How the game ended, once it has; the end screen is shown while this is set. */
  protected readonly outcome = computed<EndOutcome | null>(() => {
    const status = this.state()?.status;
    return status === 'WON' || status === 'LOST' ? status : null;
  });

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
          this.state.set(state);
          this.layout.set(layout);
        },
        error: (e: unknown) => this.loadError.set(describe(e, 'The game could not be loaded.')),
      });
  }

  /** Sends a move to the server and shows the state that comes back. */
  protected onMove(direction: Direction): void {
    if (!this.canMove()) {
      return;
    }
    this.moving.set(true);
    this.gameService.move(this.gameId, direction).subscribe({
      next: (state) => {
        const livesLost = state.events.filter((event): event is LifeLost => event.type === 'LifeLost');
        this.timesDied.update((count) => count + livesLost.length);
        const last = livesLost.at(-1);
        if (last) {
          this.lastDeath.set(last.cause);
        }
        this.state.set(state);
        this.notice.set(null);
        this.moving.set(false);
      },
      error: (e: unknown) => {
        this.notice.set(moveNotice(e));
        this.moving.set(false);
      },
    });
  }

  /** Starts the same maze over from the end screen; the end screen goes away with the new state. */
  protected onRestart(): void {
    this.gameService.restart(this.gameId).subscribe({
      next: (state) => {
        this.timesDied.set(0);
        this.lastDeath.set('ENEMY');
        this.state.set(state);
        this.notice.set(null);
      },
      error: (e: unknown) => this.notice.set(describe(e, 'The game could not be restarted.')),
    });
  }

  /** Leaves the game from the end screen, back to the start screen. */
  protected onQuit(): void {
    void this.router.navigate(['/']);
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
