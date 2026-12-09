import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MenuMusicService } from './services/menu-music.service';

/**
 * The page frame: the game's title and, below it, whichever page the router shows. It also starts
 * the menu music, which plays across the menu pages, at the player's first click or key press.
 */
@Component({
  host: {
    '(document:pointerdown)': 'music.wake($event)',
    '(document:keydown)': 'music.wake($event)',
  },
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.component.css',
  templateUrl: './app.component.html',
})
export class AppComponent {
  protected readonly music = inject(MenuMusicService);
}
