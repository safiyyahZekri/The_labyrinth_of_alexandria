import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MazeLayout } from '../../models/maze';
import { MazePreviewComponent } from './maze-preview.component';

const LAYOUT: MazeLayout = {
  id: 'tiny',
  width: 3,
  height: 2,
  cells: [
    ['WALL', 'ENTRANCE', 'WALL'],
    ['FLOOR', 'LOOPHOLE', 'EXIT'],
  ],
};

describe('MazePreviewComponent', () => {
  let fixture: ComponentFixture<MazePreviewComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(MazePreviewComponent);
    fixture.componentRef.setInput('layout', LAYOUT);
    fixture.detectChanges();
    host = fixture.nativeElement;
  });

  it('draws every cell of the maze, in row order', () => {
    const types = Array.from(host.querySelectorAll('.cell')).map((c) => c.getAttribute('data-type'));
    expect(types).toEqual(['WALL', 'ENTRANCE', 'WALL', 'FLOOR', 'LOOPHOLE', 'EXIT']);
  });

  it('sizes its grid to the maze', () => {
    const preview = host.querySelector<HTMLElement>('.preview')!;
    expect(preview.style.getPropertyValue('--cols')).toBe('3');
    expect(preview.style.getPropertyValue('--rows')).toBe('2');
  });

  it('describes the maze for screen readers', () => {
    const preview = host.querySelector('.preview')!;
    expect(preview.getAttribute('role')).toBe('img');
    expect(preview.getAttribute('aria-label')).toBe('Map of maze tiny, 3 by 2 cells');
  });

  it('shows the whole maze: no fog, hero, enemies or gems', () => {
    expect(host.querySelector('[data-fog]')).toBeNull();
    expect(host.querySelector('.entity')).toBeNull();
  });
});
