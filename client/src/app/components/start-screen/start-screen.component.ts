import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { LEVELS, Level } from '../../models/game';
import { MazeSummary } from '../../models/maze';
import { GameService } from '../../services/game.service';
import { NAME_MAX_LENGTH, PlayerNameService } from '../../services/player-name.service';
import { StartMusic } from './start-music';
import { drawTitleCloud } from './title-cloud';
import { Wanderers } from './wanderers';

/** What the start screen shows under the title. */
export type StartView = 'menu' | 'form' | 'credits';

/** The people shown on the credits panel. */
export const CREDITS: readonly string[] = ['Adham Hamada', 'Jana Bialy', 'Safiyyah Zekri', 'Youssef Mohamed'];

/**
 * The first page: the game's title over a glimpse of a maze, with a menu. "Start Game" opens the
 * form where the player enters a name, picks a maze and a level, and starts a game; once the server
 * has created the game, the page moves on to the game page for it. "Credits" shows the team.
 *
 * It keeps no game rules: the list of mazes comes from the server, and the server decides whether
 * the request is valid.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'wake($event)',
    '(document:keydown)': 'wake($event)',
  },
  selector: 'app-start-screen',
  styleUrl: './start-screen.component.css',
  templateUrl: './start-screen.component.html',
})
export class StartScreenComponent {
  private readonly gameService = inject(GameService);
  private readonly playerNames = inject(PlayerNameService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly music = new StartMusic();

  protected readonly levels = LEVELS;
  protected readonly credits = CREDITS;
  protected readonly nameMaxLength = NAME_MAX_LENGTH;

  /** The name saved in the browser (shared with other pages); '' until the player has given one. */
  protected readonly savedName = this.playerNames.name;

  /** True while the name popup is open: on the very first visit, and when the player changes it. */
  protected readonly askingName = signal(this.savedName() === '');

  /** What is typed in the name popup. */
  protected readonly nameDraft = signal(this.savedName());

  /** The menu first; the form and the credits each replace it until the player goes back. */
  protected readonly view = signal<StartView>('menu');

  protected readonly mazes = signal<readonly MazeSummary[]>([]);
  protected readonly playerName = signal(this.savedName());
  protected readonly mazeId = signal('');
  protected readonly level = signal<Level>('EASY');

  /** True while the maze list is being loaded. */
  protected readonly loading = signal(true);

  /** True from pressing the start button until the server has answered. */
  protected readonly starting = signal(false);

  /** What went wrong with the last attempt to load the mazes or start a game, if anything. */
  protected readonly error = signal<string | null>(null);

  /** Whether the music is wanted; it starts at the player's first click or key, as browsers require. */
  protected readonly soundOn = signal(this.music.enabled);

  /** The game can be started once there is a name and a maze, and no start is already running. */
  protected readonly canStart = computed(
    () => this.playerName().trim() !== '' && this.mazeId() !== '' && !this.starting(),
  );

  constructor() {
    this.loadMazes();
    if (this.askingName()) {
      this.focusLater('input[name="savedName"]');
    }

    afterNextRender(() => {
      const root = this.host.nativeElement;
      const backdrop = root.querySelector<HTMLElement>('.backdrop');
      const stage = root.querySelector<HTMLElement>('.stage');
      const cloud = root.querySelector<SVGSVGElement>('.logo-cloud');
      const title = root.querySelector<HTMLElement>('.logo');
      if (cloud && title) {
        const lines = Array.from(root.querySelectorAll<HTMLElement>('.logo-text > span'));
        const redraw = () => drawTitleCloud(cloud, title, lines);
        redraw();
        // The title's size follows the window, and its font may arrive after the first draw.
        void document.fonts?.ready.then(redraw);
        window.addEventListener('resize', redraw);
        this.destroyRef.onDestroy(() => window.removeEventListener('resize', redraw));
      }
      if (backdrop && stage) {
        const wanderers = new Wanderers(backdrop, stage);
        wanderers.start();
        this.destroyRef.onDestroy(() => wanderers.stop());
      }
    });
    this.destroyRef.onDestroy(() => this.music.dispose());
  }

  /** The player's first click or key press anywhere starts the music, if they want it. */
  protected wake(event: Event): void {
    const onToggle = (event.target as Element | null)?.closest?.('.sound-toggle');
    if (this.soundOn() && !this.music.playing && !onToggle) {
      this.music.start();
    }
  }

  protected toggleSound(): void {
    const on = !this.soundOn();
    this.soundOn.set(on);
    this.music.enabled = on;
    if (on) {
      this.music.start();
    } else {
      this.music.stop();
    }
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

  /**
   * Switches what is shown under the title, and moves keyboard focus into it (the name box, the
   * credits' back button, or the menu button the player came from) so keyboard players are not lost.
   */
  protected show(view: StartView, focus?: string): void {
    this.music.click();
    this.view.set(view);
    const target = focus ?? (view === 'form' ? 'input[name="playerName"]' : view === 'credits' ? '.back' : '.menu-btn');
    this.focusLater(target);
  }

  /** Moves keyboard focus to the element matching the selector once the page has been redrawn. */
  private focusLater(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  /** Opens the name popup again, so the player can change the saved name. */
  protected changeName(): void {
    this.music.click();
    this.nameDraft.set(this.savedName());
    this.askingName.set(true);
    this.focusLater('input[name="savedName"]');
  }

  protected onNameDraftInput(event: Event): void {
    this.nameDraft.set((event.target as HTMLInputElement).value);
  }

  /** Saves the typed name and shows the menu. Pressing Enter here also starts the music (see wake). */
  protected saveName(event: Event): void {
    event.preventDefault();
    const name = this.nameDraft().trim();
    if (name === '') {
      return;
    }
    this.music.click();
    this.playerNames.set(name);
    this.playerName.set(name);
    this.askingName.set(false);
    this.focusLater('.menu-btn');
  }

  /** Closes the name popup without saving; only possible once there is a saved name to keep. */
  protected cancelName(): void {
    if (this.savedName() === '') {
      return;
    }
    this.askingName.set(false);
    this.focusLater('.change-name');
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
    // A name typed in the form becomes the saved name too.
    this.playerNames.set(this.playerName());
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
