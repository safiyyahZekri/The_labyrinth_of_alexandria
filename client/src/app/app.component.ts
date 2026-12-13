import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ClickSoundService } from './services/click-sound.service';
import { MenuMusicService } from './services/menu-music.service';

/**
 * The page frame: the game's title and, below it, whichever page the router shows. It also starts
 * the menu music, which plays across the menu pages, at the player's first click or key press, and
 * clicks for every button and link the player clicks, on every page.
 *
 * On the game page the title is hidden, so the maze and the HUD get the whole screen. It stays in
 * the page for screen readers, which use it to name the game.
 */
@Component({
  host: {
    '(document:pointerdown)': 'music.wake($event)',
    '(document:keydown)': 'music.wake($event)',
    '(document:click)': 'clicks.onClick($event)',
  },
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.component.css',
  templateUrl: './app.component.html',
})
export class AppComponent {
  protected readonly music = inject(MenuMusicService);
  protected readonly clicks = inject(ClickSoundService);

  private readonly url = toSignal(
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: '' },
  );

  /** True while a game is on screen. */
  protected readonly onGamePage = computed(() => this.url().startsWith('/game'));
}
