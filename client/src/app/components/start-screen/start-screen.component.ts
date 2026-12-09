import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { LEVELS, Level } from '../../models/game';
import { MazeSummary } from '../../models/maze';
import { GameService } from '../../services/game.service';

/**
 * The first page: the player enters a name, picks a maze and a level, and starts a game. Once the
 * server has created the game, the page moves on to the game page for it.
 *
 * It keeps no game rules: the list of mazes comes from the server, and the server decides whether
 * the request is valid.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-start-screen',
  styleUrl: './start-screen.component.css',
  templateUrl: './start-screen.component.html',
})
export class StartScreenComponent {
  private readonly gameService = inject(GameService);
  private readonly router = inject(Router);

  protected readonly levels = LEVELS;

  protected readonly mazes = signal<readonly MazeSummary[]>([]);
  protected readonly playerName = signal('');
  protected readonly mazeId = signal('');
  protected readonly level = signal<Level>('EASY');

  /** True while the maze list is being loaded. */
  protected readonly loading = signal(true);

  /** True from pressing the start button until the server has answered. */
  protected readonly starting = signal(false);

  /** What went wrong with the last attempt to load the mazes or start a game, if anything. */
  protected readonly error = signal<string | null>(null);

  /** The game can be started once there is a name and a maze, and no start is already running. */
  protected readonly canStart = computed(
    () => this.playerName().trim() !== '' && this.mazeId() !== '' && !this.starting(),
  );

  constructor() {
    this.loadMazes();
  }

  /** Loads the maze list from the server; the first maze is selected so the form is ready to use. */
  protected loadMazes(): void {
    this.loading.set(true);
    this.error.set(null);
    this.gameService.listMazes().subscribe({
      next: (mazes) => {
        this.mazes.set(mazes);
        this.mazeId.set(mazes.length > 0 ? mazes[0].id : '');
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(describe(e, 'The mazes could not be loaded.'));
        this.loading.set(false);
      },
    });
  }

  protected onNameInput(event: Event): void {
    this.playerName.set((event.target as HTMLInputElement).value);
  }

  protected onMazeChange(event: Event): void {
    this.mazeId.set((event.target as HTMLSelectElement).value);
  }

  /** Asks the server to start the game and, once it has, opens the game page. */
  protected start(event: Event): void {
    event.preventDefault();
    if (!this.canStart()) {
      return;
    }
    this.starting.set(true);
    this.error.set(null);
    this.gameService
      .startGame({
        playerName: this.playerName().trim(),
        mazeId: this.mazeId(),
        level: this.level(),
      })
      .subscribe({
        next: (state) => void this.router.navigate(['/game', state.gameId]),
        error: (e: unknown) => {
          this.error.set(describe(e, 'The game could not be started.'));
          this.starting.set(false);
        },
      });
  }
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
