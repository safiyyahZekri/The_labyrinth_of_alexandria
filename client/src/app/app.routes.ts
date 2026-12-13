import { Routes } from '@angular/router';
import { MazeBrowserComponent } from './components/maze-browser/maze-browser.component';
import { GamePageComponent } from './components/game-page/game-page.component';
import { IntroComponent } from './components/intro/intro.component';
import { StartScreenComponent } from './components/start-screen/start-screen.component';

/**
 * The pages of the game: the start screen, the intro story, the maze browser and the game page. The board, HUD
 * and end screen are shown inside the game page, so they have no route of their own. Any unknown
 * URL goes back to the start screen.
 */
export const routes: Routes = [
  { path: '', component: StartScreenComponent, title: 'The Labyrinth of Alexandria' },
  { path: 'intro', component: IntroComponent, title: 'The Labyrinth of Alexandria — the late submission' },
  { path: 'game/:id', component: GamePageComponent, title: 'The Labyrinth of Alexandria — playing' },
  { path: 'mazes', component: MazeBrowserComponent, title: 'The Labyrinth of Alexandria — choose a maze' },
  { path: '**', redirectTo: '' },
];
