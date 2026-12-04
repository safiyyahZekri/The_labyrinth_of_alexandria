import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** The page frame: the game's title and, below it, whichever page the router shows. */
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.component.css',
  templateUrl: './app.component.html',
})
export class AppComponent {}
