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
import { Router } from '@angular/router';
import { IntroService } from '../../services/intro.service';
import { NAME_MAX_LENGTH, PlayerNameService } from '../../services/player-name.service';
import { MenuMusicService } from '../../services/menu-music.service';
import { SoundGroup, SoundSettingsService } from '../../services/sound-settings.service';
import { SoundToggleComponent } from '../sound-toggle/sound-toggle.component';
import { drawTitleCloud } from './title-cloud';
import { Wanderers } from './wanderers';

/** What the start screen shows under the title. */
export type StartView = 'menu' | 'settings' | 'credits';

/** The sound switches of the settings panel, in the order shown. */
export const SOUND_OPTIONS: readonly { group: SoundGroup; name: string; where: string }[] = [
  { group: 'menu', name: 'Menu music', where: 'Start screen and maze browser' },
  { group: 'game', name: 'Game sounds', where: 'Steps, gems, teleports, wells, ghosts and the dungeon' },
  { group: 'end', name: 'End screen', where: 'Win and game-over sounds' },
];

/** The people shown on the credits panel. */
export const CREDITS: readonly string[] = ['Adham Hamada', 'Jana Bialy', 'Safiyyah Zekri', 'Youssef Mohamed'];

/**
 * The first page: the game's title over a glimpse of a maze, with a menu. On the very first visit a
 * popup asks the player's name (saved by PlayerNameService for every page). "Start Game" plays the
 * intro story (/intro) the first time, then opens the maze browser (/mazes), where the player picks
 * a maze and a difficulty; "Settings" turns each group of sounds on or off (SoundSettingsService)
 * and can play the intro again; "Credits" shows the team.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SoundToggleComponent],
  selector: 'app-start-screen',
  styleUrl: './start-screen.component.css',
  templateUrl: './start-screen.component.html',
})
export class StartScreenComponent {
  private readonly playerNames = inject(PlayerNameService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  private readonly music = inject(MenuMusicService);
  private readonly sounds = inject(SoundSettingsService);
  private readonly intro = inject(IntroService);

  protected readonly credits = CREDITS;
  protected readonly soundOptions = SOUND_OPTIONS;

  protected readonly nameMaxLength = NAME_MAX_LENGTH;

  /** The name saved in the browser (shared with other pages); '' until the player has given one. */
  protected readonly savedName = this.playerNames.name;

  /** True while the name popup is open: on the very first visit, and when the player changes it. */
  protected readonly askingName = signal(this.savedName() === '');

  /** What is typed in the name popup. */
  protected readonly nameDraft = signal(this.savedName());

  /** The menu first; the credits replace it until the player goes back. */
  protected readonly view = signal<StartView>('menu');

  constructor() {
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
  }

  /**
   * Starts the way to a game: the intro story the first time (it then opens the maze browser), and
   * straight to the maze browser, where the player picks a maze and a difficulty, after that.
   */
  protected startGame(): void {
    void this.router.navigate([this.intro.seen() ? '/mazes' : '/intro']);
  }

  /** Plays the intro story again, from the settings panel. */
  protected watchIntro(): void {
    void this.router.navigate(['/intro']);
  }

  /**
   * Switches what is shown under the title, and moves keyboard focus into it (a panel's back
   * button, or the menu button the player came from) so keyboard players are not lost.
   */
  protected show(view: StartView, focus?: string): void {
    this.view.set(view);
    const target = focus ?? (view === 'menu' ? '.menu-btn' : '.back');
    this.focusLater(target);
  }

  /** Whether a group of sounds is on. */
  protected isOn(group: SoundGroup): boolean {
    return this.sounds[group]();
  }

  /**
   * Turns a group of sounds on or off. The menu music goes through MenuMusicService, so it also
   * starts or stops playing right away.
   */
  protected toggleSound(group: SoundGroup): void {
    const on = !this.isOn(group);
    if (group === 'menu') {
      this.music.setOn(on);
    } else {
      this.sounds.set(group, on);
    }
  }

  /** Moves keyboard focus to the element matching the selector once the page has been redrawn. */
  private focusLater(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  /** Opens the name popup again, so the player can change the saved name. */
  protected changeName(): void {
    this.nameDraft.set(this.savedName());
    this.askingName.set(true);
    this.focusLater('input[name="savedName"]');
  }

  protected onNameDraftInput(event: Event): void {
    this.nameDraft.set((event.target as HTMLInputElement).value);
  }

  /** Saves the typed name and shows the menu. Pressing Enter here also starts the music
   * (MenuMusicService.wake). */
  protected saveName(event: Event): void {
    event.preventDefault();
    const name = this.nameDraft().trim();
    if (name === '') {
      return;
    }
    this.playerNames.set(name);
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
}
