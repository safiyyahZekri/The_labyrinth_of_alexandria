import { Routes } from '@angular/router';
import { GamePageComponent } from './components/game-page/game-page.component';
import { StartScreenComponent } from './components/start-screen/start-screen.component';

/**
 * The two pages of the game. The board, HUD and end screen are shown inside the game page,
 * so they have no route of their own. Any unknown URL goes back to the start screen.
 */
export const routes: Routes = [
  { path: '', component: StartScreenComponent, title: 'The Labyrinth of Alexandria' },
  { path: 'game/:id', component: GamePageComponent, title: 'The Labyrinth of Alexandria — playing' },
  { path: '**', redirectTo: '' },
];
