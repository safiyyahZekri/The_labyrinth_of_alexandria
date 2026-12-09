import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Direction } from '../../models/direction';
import { GameState } from '../../models/game-state';
import { MazeLayout } from '../../models/maze';
import { GameService } from '../../services/game.service';
import { MazeBoardComponent } from '../maze-board/maze-board.component';

/**
 * The page of one running game. It loads the game and its maze, shows them on the board, and sends
 * every move the player asks for to the server. The server alone decides what a move does; the page
 * only shows the state it gets back.
 *
 * The HUD, the pause/resume/restart buttons and the end screen are added to this page by their own
 * components.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MazeBoardComponent, RouterLink],
  selector: 'app-game-page',
  styleUrl: './game-page.component.css',
  templateUrl: './game-page.component.html',
})
export class GamePageComponent {
  private readonly gameService = inject(GameService);
  private readonly gameId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';

  protected readonly state = signal<GameState | null>(null);
  protected readonly layout = signal<MazeLayout | null>(null);

  /** True while a move is on its way to the server and back. */
  protected readonly moving = signal(false);

  /** Why the game could not be loaded; the page cannot continue then. */
  protected readonly loadError = signal<string | null>(null);

  /** A note about the last move, such as a wall in the way; cleared by the next move that works. */
  protected readonly notice = signal<string | null>(null);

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
