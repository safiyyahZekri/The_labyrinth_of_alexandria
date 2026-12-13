import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LifeLossCause } from '../../models/position';

/**
 * When the scene is over, in milliseconds after it starts: the hero is dead and the screen has
 * dimmed, so the loss text can come in. Kept in step with the CSS.
 */
export const MAZE_DEATH_ENDS_AT = 7800;

/** In escape mode (a win), when the light has filled the screen and the win scene can take over. */
export const MAZE_ESCAPE_ENDS_AT = 2000;

/**
 * The loss screen's scene, seen from above in a maze built from the board's own tiles and lit only
 * by the hero's torch. He runs up through the corridors towards the glowing exit, looking back over
 * his shoulder, and thinks he has made it. Then he dies the way his last life was lost:
 * - WELL: a hooded enemy steps out of the exit in front of him; he jumps, backs away from it, and
 *   falls into a well behind him;
 * - ENEMY: a hooded enemy steps out of the exit in front of him, another comes along the corridor
 *   and the one that chased him through the dark catches up; he flees into a dead end, and they
 *   corner him there.
 *
 * Everything runs on CSS animations with fixed delays (see the CSS for the timeline); the maze, the
 * sprites and the run and camera keyframes come from tools/sprites/maze-death-scene.py.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-maze-death-scene',
  styleUrl: './maze-death-scene.component.css',
  templateUrl: './maze-death-scene.component.html',
})
export class MazeDeathSceneComponent {
  /** What took his last life. */
  readonly cause = input<LifeLossCause>('ENEMY');

  /**
   * A win instead: just the end of his run, the last corridor up into the exit, and a burst of light
   * as he steps into it (MAZE_ESCAPE_ENDS_AT). No enemies, no well.
   */
  readonly escape = input(false);

  /**
   * Eyes that open in the dark once he is gone: where (in % of the screen), when they open (s) and
   * how often they blink (s). Kept out of the top left, where he dies, and clear of the loss text
   * and buttons in the middle.
   */
  protected readonly watchers = [
    { x: 66, y: 5, delay: 6.6, blink: 3.1 },
    { x: 90, y: 14, delay: 7.3, blink: 4.3 },
    { x: 84, y: 44, delay: 7.0, blink: 3.7 },
    { x: 94, y: 64, delay: 6.8, blink: 2.9 },
    { x: 79, y: 88, delay: 7.5, blink: 4.0 },
    { x: 15, y: 52, delay: 7.1, blink: 3.4 },
    { x: 6, y: 74, delay: 7.8, blink: 4.6 },
    { x: 24, y: 90, delay: 7.9, blink: 3.9 },
  ];
}
