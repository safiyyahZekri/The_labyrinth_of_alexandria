import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { StartMusic } from './menu-music';
import { SoundSettingsService } from './sound-settings.service';

/**
 * The music of the menu pages (the start screen and the maze browser), shared by the whole app so
 * it keeps playing from one menu page to the next instead of starting again. It fades out when the
 * game page opens, and comes back when the player returns to a menu page.
 *
 * Browsers only let sound start after the player has clicked or pressed a key, so the app frame
 * calls wake() on every click and key press; the first one starts the music if it is wanted.
 *
 * Whether it is wanted is the "menu" choice of SoundSettingsService, which the ♪ button and the
 * settings panel both change through toggle() and setOn().
 */
@Injectable({ providedIn: 'root' })
export class MenuMusicService {
  private readonly music = new StartMusic();
  private readonly settings = inject(SoundSettingsService);
  private readonly on = this.settings.menu;

  /** False while a game is on screen. */
  private onMenu = true;

  /** Whether the player wants the music; remembered between visits. */
  readonly soundOn = this.on;

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.onMenu = isMenuPage(e.urlAfterRedirects);
        if (this.onMenu && this.on()) {
          this.music.start();
        } else {
          this.music.stop();
        }
      });
    inject(DestroyRef).onDestroy(() => this.music.dispose());
  }

  /** Called on every click and key press: starts the music if it is wanted and not playing yet. */
  wake(event: Event): void {
    // The sound button handles its own click; starting here first would undo turning it off.
    const onToggle = (event.target as Element | null)?.closest?.('.sound-toggle');
    if (this.onMenu && this.on() && !this.music.playing && !onToggle) {
      this.music.start();
    }
  }

  /** Turns the music on or off, and remembers the choice. */
  toggle(): void {
    this.setOn(!this.on());
  }

  /** Turns the music on or off as the player chose, and remembers the choice. */
  setOn(on: boolean): void {
    this.settings.set('menu', on);
    if (on && this.onMenu) {
      this.music.start();
    } else {
      this.music.stop();
    }
  }

  /** A short click for menu buttons. */
  click(): void {
    this.music.click();
  }
}

/** Every page but the game page is a menu page. */
function isMenuPage(url: string): boolean {
  return !url.startsWith('/game');
}
