import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MazeLayout } from '../../models/maze';
import { tilesOf } from '../maze-board/maze-tiles';

/**
 * A picture of a whole maze, for choosing one: the terrain only, with no fog, hero, enemies or
 * gems. It uses the board's own tiles (maze-tiles.ts), so it looks like the board the player will
 * walk, and it shrinks the cells so the maze fits whatever box it is placed in.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-maze-preview',
  styleUrl: './maze-preview.component.css',
  templateUrl: './maze-preview.component.html',
})
export class MazePreviewComponent {
  /** The maze to draw. */
  readonly layout = input.required<MazeLayout>();

  /** The sprite tiles of every cell, in row order. */
  protected readonly cells = computed(() => tilesOf(this.layout()));

  /** A short description for screen readers, because the preview itself is a picture. */
  protected readonly description = computed(() => {
    const { id, width, height } = this.layout();
    return `Map of maze ${id}, ${width} by ${height} cells`;
  });
}
