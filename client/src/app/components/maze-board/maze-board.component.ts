import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Direction, directionForKey } from '../../models/direction';
import { MazeLayout } from '../../models/maze';
import { Position } from '../../models/position';
import { cellsInSight, DEFAULT_SIGHT_RADIUS, FogState } from './fog';
import { GEM_TILE, tilesOf } from './maze-tiles';

/**
 * Draws a maze with the hero, the enemies and the gems on it, and turns the arrow keys into move
 * requests.
 *
 * The board only shows what it is given and asks for moves; it knows no game rule. The page that
 * owns the game sends each requested move to the server and passes the new positions back in, so
 * whether a move was legal, and what it caused, is always decided by the server.
 *
 * While `fog` is on, the board shows only what the hero can see (see fog.ts). Cells the hero saw
 * earlier stay on the map, dimmed, with the gems seen there but not the enemies. The board remembers
 * what was seen until it is given a different layout.
 */
/** Which way the hero faces on the board. */
export type Facing = 'up' | 'down' | 'left' | 'right';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:keydown)': 'onKeyDown($event)' },
  selector: 'app-maze-board',
  styleUrl: './maze-board.component.css',
  templateUrl: './maze-board.component.html',
})
export class MazeBoardComponent {
  /** The terrain to draw. */
  readonly layout = input.required<MazeLayout>();

  /** Where the hero stands. */
  readonly hero = input.required<Position>();

  /** Where the enemies stand. */
  readonly enemies = input<readonly Position[]>([]);

  /** Where the gems lie. */
  readonly gems = input<readonly Position[]>([]);

  /** While true the arrow keys are ignored, for example while a move is in flight or the game is over. */
  readonly disabled = input(false);

  /** Emits the direction of an arrow key the player pressed. */
  readonly moveRequested = output<Direction>();

  /** Whether to hide what the hero cannot see. Turn it off to show the whole maze, as at game end. */
  readonly fog = input(true);

  /**
   * The game's turn, if the page knows it: at turn 0 (a new or restarted game) the hero faces the
   * player, whichever way he last went.
   */
  readonly turn = input<number | null>(null);

  /** How far the hero sees, in cells. */
  readonly sightRadius = input(DEFAULT_SIGHT_RADIUS);

  /** The cells the hero sees now, or null when there is no fog. */
  private readonly sight = computed(() =>
    this.fog() ? cellsInSight(this.layout(), this.hero(), this.sightRadius()) : null,
  );

  /** Every cell seen so far on this layout; it starts empty again when the layout changes. */
  private readonly explored = linkedSignal<
    { layout: MazeLayout; sight: ReadonlySet<number> | null; turn: number | null },
    ReadonlySet<number>
  >({
    source: () => ({ layout: this.layout(), sight: this.sight(), turn: this.turn() }),
    computation: ({ layout, sight, turn }, previous) => {
      // A new layout, or turn 0 of a restarted game, starts with nothing seen yet.
      const keep = previous?.source.layout === layout && turn !== 0;
      const seen = new Set(keep ? previous.value : []);
      sight?.forEach((cell) => seen.add(cell));
      return seen;
    },
  });

  /**
   * The sprite tiles of every cell, in row order, with how the fog shows it. The light itself is
   * one smooth circle round the hero (the torchlight, in the template), not cell by cell.
   */
  protected readonly cells = computed(() =>
    tilesOf(this.layout()).map((tile, i) => ({ ...tile, fog: this.fogAt(i) })),
  );

  /** The enemies the hero can see. */
  protected readonly shownEnemies = computed(() =>
    this.enemies().filter((e) => this.fogAt(this.indexOf(e)) === 'visible'),
  );

  /**
   * Which way the hero faces: the way he last moved ('down' at first, and again at turn 0 of a
 * restarted game, towards the player). Moving
   * up shows his back; left and right show him from the front, turned that way.
   */
  protected readonly facing = linkedSignal<{ layout: MazeLayout; hero: Position; turn: number | null }, Facing>({
    source: () => ({ layout: this.layout(), hero: this.hero(), turn: this.turn() }),
    computation: ({ layout, hero, turn }, previous) => {
      if (!previous || previous.source.layout !== layout || turn === 0) {
        return 'down';
      }
      const from = previous.source.hero;
      const dx = hero.x - from.x;
      const dy = hero.y - from.y;
      // Only a single step shows which way he went; a teleport or a fresh start keeps the old facing.
      if (Math.abs(dx) + Math.abs(dy) !== 1) {
        return previous.value;
      }
      return dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
    },
  });

  /**
   * True when the hero's last move was a jump rather than a step (a restart, being sent back to
   * the entrance after a lost life, a loophole): he and the camera are put there at once instead
   * of sliding across the maze.
   */
  protected readonly jumped = linkedSignal<Position, boolean>({
    source: () => this.hero(),
    computation: (hero, previous) =>
      !!previous && Math.abs(hero.x - previous.source.x) + Math.abs(hero.y - previous.source.y) > 1,
  });

  /** The exits the hero can see or has seen: their light shows through the dark. */
  protected readonly shownExits = computed(() => {
    const { cells } = this.layout();
    return cells
      .flatMap((row, y) => row.map((type, x) => ({ type, x, y })))
      .filter(({ type, x, y }) => type === 'EXIT' && this.fogAt(this.indexOf({ x, y })) !== 'hidden');
  });

  /** The atlas tile every gem is drawn with. */
  protected readonly gemTile = GEM_TILE;

  /** The gems the hero can see or has seen. */
  protected readonly shownGems = computed(() =>
    this.gems().filter((g) => this.fogAt(this.indexOf(g)) !== 'hidden'),
  );

  /** A short description for screen readers, because the board itself is a picture. */
  protected readonly description = computed(() => {
    const { id, width, height } = this.layout();
    return `Maze ${id}, ${width} by ${height} cells`;
  });

  private fogAt(index: number): FogState {
    const sight = this.sight();
    if (sight === null || sight.has(index)) {
      return 'visible';
    }
    return this.explored().has(index) ? 'remembered' : 'hidden';
  }

  private indexOf(position: Position): number {
    return position.y * this.layout().width + position.x;
  }

  /**
   * Turns an arrow key into a move request. One key press is one move: a key that is held down
   * repeats, but only the first press counts, so the player cannot flood the server. Arrow keys
   * combined with Ctrl, Alt, Meta or Shift, and keys pressed in a form field, are left alone.
   */
  protected onKeyDown(event: KeyboardEvent): void {
    if (this.disabled() || event.repeat) {
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || isTypingTarget(event)) {
      return;
    }
    const direction = directionForKey(event.key);
    if (direction === null) {
      return;
    }
    event.preventDefault(); // stops the arrow keys from scrolling the page
    this.moveRequested.emit(direction);
  }
}

/** Whether the key was pressed while the player is typing into a form field. */
function isTypingTarget(event: KeyboardEvent): boolean {
  const target = event.target;
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))
  );
}
