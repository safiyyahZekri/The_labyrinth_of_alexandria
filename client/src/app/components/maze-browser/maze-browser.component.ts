import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Level, LEVELS } from '../../models/game';
import { MazeLayout, MazeSummary } from '../../models/maze';
import { GameService } from '../../services/game.service';
import { PlayerNameService } from '../../services/player-name.service';
import { MazePreviewComponent } from '../maze-preview/maze-preview.component';
import { SoundToggleComponent } from '../sound-toggle/sound-toggle.component';
import { Wanderers } from '../start-screen/wanderers';
import { followPointer } from './pointer-effects';

/** One card of the browser: a maze from the list, and its layout once that has arrived. */
export interface MazeCard {
  readonly summary: MazeSummary;
  /** The layout, or null while it is loading or after it failed. */
  readonly layout: MazeLayout | null;
  /** What went wrong loading the layout, if anything. */
  readonly error: string | null;
}

/**
 * Shows every maze the server offers as a card with a picture of the whole maze and a Play button,
 * over the start screen's maze (with its enemies wandering) seen through frosted glass.
 *
 * It asks the server for the list of mazes, then for every maze's layout at once, and fills each
 * card in as its layout arrives; a layout that fails shows an error and a retry on its own card.
 * Pressing Play opens a popup over the page where the player picks the difficulty; picking one
 * asks the server to start that maze at that level for the player named on the start screen
 * (PlayerNameService), then opens the game page. Without a saved name (someone opened /mazes
 * directly) it sends the player back to the start screen, which asks for one.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MazePreviewComponent, RouterLink, SoundToggleComponent],
  selector: 'app-maze-browser',
  styleUrl: './maze-browser.component.css',
  templateUrl: './maze-browser.component.html',
})
export class MazeBrowserComponent {
  private readonly gameService = inject(GameService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly playerNames = inject(PlayerNameService);

  protected readonly levels = LEVELS;

  /** The maze whose difficulty popup is open, or null when it is closed. */
  protected readonly picking = signal<string | null>(null);

  protected readonly title = mazeTitle;
  protected readonly levelName = levelName;

  /** One card per maze, in the order the server lists them: from the easiest path to the hardest. */
  protected readonly cards = signal<readonly MazeCard[]>([]);

  /** The mazes whose fog the player has lifted to preview the layout. */
  private readonly revealed = signal<ReadonlySet<string>>(new Set());

  /** True while the maze list is being loaded. */
  protected readonly loading = signal(true);

  /** What went wrong loading the maze list, if anything. */
  protected readonly error = signal<string | null>(null);

  /** True from picking a difficulty until the server has answered. */
  protected readonly starting = signal(false);

  /** What went wrong starting the game, shown in the difficulty popup. */
  protected readonly startError = signal<string | null>(null);

  constructor() {
    if (!this.playerNames.hasName()) {
      // Opened directly, before the start screen asked for a name: go there first.
      void this.router.navigate(['/']);
      return;
    }
    this.loadMazes();
    this.startBackdrop();
  }

  /** Starts the enemies behind the glass and the effects that follow the mouse. */
  private startBackdrop(): void {
    // The same enemies as on the start screen wander the maze behind the glass.
    afterNextRender(() => {
      const root = this.host.nativeElement;
      const backdrop = root.querySelector<HTMLElement>('.backdrop');
      const stage = root.querySelector<HTMLElement>('.stage');
      if (backdrop && stage) {
        const wanderers = new Wanderers(backdrop, stage);
        wanderers.start();
        this.destroyRef.onDestroy(() => wanderers.stop());
      }
      // The torchlight and the tilting cards follow the mouse (pointer-effects.ts).
      const page = root.querySelector<HTMLElement>('.browser');
      if (page && typeof requestAnimationFrame === 'function') {
        this.destroyRef.onDestroy(followPointer(page));
      }
    });
  }

  /** Loads the maze list, then every maze's layout at once. */
  protected loadMazes(): void {
    this.loading.set(true);
    this.error.set(null);
    this.gameService
      .listMazes()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (mazes) => {
          this.cards.set(mazes.map((summary) => ({ summary, layout: null, error: null })));
          this.loading.set(false);
          mazes.forEach((maze) => this.loadLayout(maze.id));
        },
        error: (e: unknown) => {
          this.error.set(describe(e, 'The mazes could not be loaded.'));
          this.loading.set(false);
        },
      });
  }

  /** Loads one maze's layout into its card. */
  protected loadLayout(mazeId: string): void {
    this.update(mazeId, { layout: null, error: null });
    this.gameService
      .getMazeLayout(mazeId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (layout) => this.update(mazeId, { layout }),
        error: (e: unknown) => this.update(mazeId, { error: describe(e, 'This maze could not be loaded.') }),
      });
  }

  /** True once the player has lifted the fog over this maze's picture. */
  protected isRevealed(mazeId: string): boolean {
    return this.revealed().has(mazeId);
  }

  /** Lifts the fog over a maze's picture, or brings it back. */
  protected toggleReveal(mazeId: string): void {
    this.revealed.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(mazeId)) {
        next.add(mazeId);
      }
      return next;
    });
  }

  /** Opens the difficulty popup for a maze, with the keyboard focus on its first choice. */
  protected play(mazeId: string): void {
    this.startError.set(null);
    this.picking.set(mazeId);
    this.focusAfterRender('.difficulty .level');
  }

  /**
   * Asks the server to start the maze at the level picked, with the saved name, and once it has,
   * opens the game page. If the server refuses, the popup stays open and shows why.
   */
  protected pick(level: Level): void {
    const mazeId = this.picking();
    if (mazeId === null || this.starting()) {
      return;
    }
    const playerName = this.playerNames.name();
    if (playerName === '') {
      void this.router.navigate(['/']);
      return;
    }
    this.starting.set(true);
    this.startError.set(null);
    this.gameService
      .startGame({ playerName, mazeId, level })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (state) => void this.router.navigate(['/game', state.gameId]),
        error: (e: unknown) => {
          this.startError.set(describe(e, 'The game could not be started.'));
          this.starting.set(false);
        },
      });
  }

  /** Closes the popup and puts the focus back on the Play button that opened it. */
  protected close(): void {
    if (this.starting()) {
      return;
    }
    const mazeId = this.picking();
    this.picking.set(null);
    if (mazeId !== null) {
      this.focusAfterRender(`.card[data-maze="${CSS.escape(mazeId)}"] .play`);
    }
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  private update(mazeId: string, change: Partial<MazeCard>): void {
    this.cards.update((cards) => cards.map((c) => (c.summary.id === mazeId ? { ...c, ...change } : c)));
  }
}

/** A level as shown on its button: "MEDIUM" becomes "Medium". */
export function levelName(level: Level): string {
  return level[0] + level.slice(1).toLowerCase();
}

/** A maze id as a title: "sunken-library" becomes "Sunken Library". */
export function mazeTitle(id: string): string {
  return id
    .split(/[-_\s]+/)
    .filter((word) => word !== '')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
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
