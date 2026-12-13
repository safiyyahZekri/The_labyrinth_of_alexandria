import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Direction } from '../../models/direction';
import { MazeLayout } from '../../models/maze';
import { GEM_SPARKLE_MS, MazeBoardComponent } from './maze-board.component';

/** A 4 x 3 maze: the entrance is at (1, 1) and the exit at (3, 1). */
const LAYOUT: MazeLayout = {
  id: 'test-maze',
  width: 4,
  height: 3,
  cells: [
    ['WALL', 'WALL', 'WALL', 'WALL'],
    ['WALL', 'ENTRANCE', 'FLOOR', 'EXIT'],
    ['WALL', 'WELL', 'LOOPHOLE', 'WALL'],
  ],
};

describe('MazeBoardComponent', () => {
  let fixture: ComponentFixture<MazeBoardComponent>;
  let component: MazeBoardComponent;
  let requested: Direction[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MazeBoardComponent] }).compileComponents();

    fixture = TestBed.createComponent(MazeBoardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('layout', LAYOUT);
    fixture.componentRef.setInput('hero', { x: 1, y: 1 });
    requested = [];
    component.moveRequested.subscribe((d) => requested.push(d));
    await settle();
  });

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function pressKey(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, ...init });
    window.dispatchEvent(event);
    return event;
  }

  function entities(kind: string): { x: string | null; y: string | null }[] {
    const found = fixture.nativeElement.querySelectorAll(
      `.entity.${kind}`,
    ) as NodeListOf<HTMLElement>;
    return Array.from(found).map((e) => ({
      x: e.getAttribute('data-x'),
      y: e.getAttribute('data-y'),
    }));
  }

  describe('drawing', () => {
    it('draws one cell per maze cell, in row order, with the terrain of each', () => {
      const cells = Array.from(
        fixture.nativeElement.querySelectorAll('.cell') as NodeListOf<HTMLElement>,
      ).map((c) => c.getAttribute('data-type'));

      expect(cells).toEqual(LAYOUT.cells.flat());
    });

    it('describes the board for screen readers', () => {
      const board = fixture.nativeElement.querySelector('.board') as HTMLElement;

      expect(board.getAttribute('role')).toBe('img');
      expect(board.getAttribute('aria-label')).toBe('Maze test-maze, 4 by 3 cells');
    });

    it('draws the hero where it stands', () => {
      expect(entities('hero')).toEqual([{ x: '1', y: '1' }]);
    });

    it('moves the hero when the input changes', async () => {
      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();

      expect(entities('hero')).toEqual([{ x: '2', y: '1' }]);
    });

    it('draws no enemies and no gems when there are none', () => {
      expect(entities('enemy')).toEqual([]);
      expect(entities('gem')).toEqual([]);
    });

    it('draws every enemy and every gem at its position', async () => {
      fixture.componentRef.setInput('enemies', [
        { x: 2, y: 1 },
        { x: 3, y: 1 },
      ]);
      fixture.componentRef.setInput('gems', [{ x: 1, y: 2 }]);
      await settle();

      expect(entities('enemy')).toEqual([
        { x: '2', y: '1' },
        { x: '3', y: '1' },
      ]);
      expect(entities('gem')).toEqual([{ x: '1', y: '2' }]);
    });

    it('starts the sparkle of gems lying apart at different points of the loop', async () => {
      fixture.componentRef.setInput('gems', [
        { x: 1, y: 2 },
        { x: 2, y: 1 },
      ]);
      await settle();

      const gems = fixture.nativeElement.querySelectorAll('.gem') as NodeListOf<HTMLElement>;
      const delays = Array.from(gems).map((g) =>
        parseFloat(g.style.getPropertyValue('--sparkle-delay')),
      );
      expect(delays[0]).not.toBe(delays[1]);
      for (const delay of delays) {
        expect(delay).toBeLessThanOrEqual(0);
        expect(delay).toBeGreaterThan(-GEM_SPARKLE_MS);
      }
    });

    it('removes a gem once it is no longer in the input', async () => {
      fixture.componentRef.setInput('gems', [{ x: 1, y: 2 }]);
      await settle();
      fixture.componentRef.setInput('gems', []);
      await settle();

      expect(entities('gem')).toEqual([]);
    });
  });

  describe('figures', () => {
    function figure(kind: string, n = 0): HTMLElement {
      return fixture.nativeElement.querySelectorAll(`.entity.${kind}`)[n] as HTMLElement;
    }

    it('starts the hero facing the player, idling, with the rows of that pose', () => {
      const hero = figure('hero');

      expect(hero.getAttribute('data-facing')).toBe('DOWN');
      expect(hero.hasAttribute('data-step')).toBe(false);
      expect(hero.style.getPropertyValue('--idle-row')).toBe('3');
      expect(hero.style.getPropertyValue('--walk-row')).toBe('0');
    });

    it('turns the hero the way it stepped and plays a walk for each step', async () => {
      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();
      expect(figure('hero').getAttribute('data-facing')).toBe('RIGHT');
      expect(figure('hero').getAttribute('data-step')).toBe('1');

      fixture.componentRef.setInput('hero', { x: 1, y: 1 });
      await settle();
      expect(figure('hero').getAttribute('data-facing')).toBe('LEFT');
      expect(figure('hero').getAttribute('data-step')).toBe('0');
      expect(figure('hero').style.getPropertyValue('--flip')).toBe('-1');
    });

    it('stands the hero as at the start when a loophole throws him across the maze', async () => {
      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();
      expect(figure('hero').getAttribute('data-facing')).toBe('RIGHT');
      fixture.componentRef.setInput('hero', { x: 1, y: 2 }); // not a neighbour: a jump
      await settle();

      expect(figure('hero').getAttribute('data-facing')).toBe('DOWN');
      expect(figure('hero').hasAttribute('data-step')).toBe(false);
    });

    it('stands the hero as at the start when a lost life sends him back to the entrance', async () => {
      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();
      fixture.componentRef.setInput('hero', { x: 3, y: 1 });
      await settle();
      expect(figure('hero').getAttribute('data-facing')).toBe('RIGHT');

      fixture.componentRef.setInput('hero', { x: 1, y: 1 }); // two cells away: sent back, not a step
      await settle();

      expect(figure('hero').getAttribute('data-facing')).toBe('DOWN');
      expect(figure('hero').hasAttribute('data-step')).toBe(false);
    });

    it('turns each enemy towards the hero, whichever way it steps, and still walks', async () => {
      fixture.componentRef.setInput('fog', false);
      fixture.componentRef.setInput('enemies', [{ x: 3, y: 1 }]);
      await settle();
      fixture.componentRef.setInput('enemies', [{ x: 3, y: 2 }]); // steps down; the hero is left
      await settle();

      expect(figure('enemy').getAttribute('data-facing')).toBe('LEFT');
      expect(figure('enemy').getAttribute('data-step')).toBe('1');
      expect(figure('enemy').style.getPropertyValue('--idle-row')).toBe('3');
    });

    it('keeps the enemies facing the hero as the hero moves', async () => {
      fixture.componentRef.setInput('fog', false);
      fixture.componentRef.setInput('enemies', [{ x: 2, y: 2 }]);
      await settle();
      expect(figure('enemy').getAttribute('data-facing')).toBe('LEFT'); // diagonal: sideways

      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();
      expect(figure('enemy').getAttribute('data-facing')).toBe('UP');
      expect(figure('enemy').hasAttribute('data-step')).toBe(false); // it turned, it did not walk
    });
  });

  describe('arrow keys', () => {
    it('requests the direction of each arrow key', () => {
      pressKey('ArrowUp');
      pressKey('ArrowDown');
      pressKey('ArrowLeft');
      pressKey('ArrowRight');

      expect(requested).toEqual(['UP', 'DOWN', 'LEFT', 'RIGHT']);
    });

    it('stops the browser from scrolling when it handles an arrow key', () => {
      expect(pressKey('ArrowDown').defaultPrevented).toBe(true);
    });

    it('ignores other keys and leaves them to the browser', () => {
      const event = pressKey('a');

      expect(requested).toEqual([]);
      expect(event.defaultPrevented).toBe(false);
    });

    it('counts a held-down key only once', () => {
      pressKey('ArrowUp');
      pressKey('ArrowUp', { repeat: true });
      pressKey('ArrowUp', { repeat: true });

      expect(requested).toEqual(['UP']);
    });

    it('leaves shortcuts that use a modifier key alone', () => {
      pressKey('ArrowLeft', { altKey: true });
      pressKey('ArrowLeft', { ctrlKey: true });
      pressKey('ArrowLeft', { metaKey: true });
      pressKey('ArrowLeft', { shiftKey: true });

      expect(requested).toEqual([]);
    });

    it('ignores keys pressed while typing in a form field', () => {
      const input = document.createElement('input');
      document.body.appendChild(input);
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
      });
      input.dispatchEvent(event);
      input.remove();

      expect(requested).toEqual([]);
      expect(event.defaultPrevented).toBe(false);
    });

    it('ignores the keys while disabled, and leaves them to the browser', async () => {
      fixture.componentRef.setInput('disabled', true);
      await settle();

      const event = pressKey('ArrowUp');

      expect(requested).toEqual([]);
      expect(event.defaultPrevented).toBe(false);
    });

    it('listens again once it is enabled', async () => {
      fixture.componentRef.setInput('disabled', true);
      await settle();
      fixture.componentRef.setInput('disabled', false);
      await settle();

      pressKey('ArrowUp');

      expect(requested).toEqual(['UP']);
    });

    it('stops listening once the board is destroyed', () => {
      fixture.destroy();

      pressKey('ArrowUp');

      expect(requested).toEqual([]);
    });
  });

  describe('fog of war', () => {
    /** A straight corridor, 7 cells long; the hero sees 4.5 cells, so not from one end to the other. */
    const CORRIDOR: MazeLayout = {
      id: 'corridor',
      width: 9,
      height: 3,
      cells: [
        Array<'WALL'>(9).fill('WALL'),
        ['WALL', ...Array<'FLOOR'>(7).fill('FLOOR'), 'WALL'],
        Array<'WALL'>(9).fill('WALL'),
      ],
    };

    function fogAt(x: number, y: number): string | null {
      const cells = fixture.nativeElement.querySelectorAll('.cell') as NodeListOf<HTMLElement>;
      return cells[y * CORRIDOR.width + x].getAttribute('data-fog');
    }

    beforeEach(async () => {
      fixture.componentRef.setInput('layout', CORRIDOR);
      fixture.componentRef.setInput('hero', { x: 1, y: 1 });
      await settle();
    });

    it('shows what the hero sees and hides the rest', () => {
      expect(fogAt(1, 1)).toBe('visible');
      expect(fogAt(5, 1)).toBe('visible');
      expect(fogAt(0, 0)).toBe('visible'); // the walls around the hero
      expect(fogAt(7, 1)).toBe('hidden');
    });

    it('draws only the enemies and gems in sight', async () => {
      fixture.componentRef.setInput('enemies', [
        { x: 3, y: 1 },
        { x: 7, y: 1 },
      ]);
      fixture.componentRef.setInput('gems', [
        { x: 2, y: 1 },
        { x: 7, y: 1 },
      ]);
      await settle();

      expect(entities('enemy')).toEqual([{ x: '3', y: '1' }]);
      expect(entities('gem')).toEqual([{ x: '2', y: '1' }]);
    });

    it('remembers the cells seen before, with their gems but not their enemies', async () => {
      fixture.componentRef.setInput('enemies', [{ x: 1, y: 1 }]);
      fixture.componentRef.setInput('gems', [{ x: 2, y: 1 }]);
      fixture.componentRef.setInput('hero', { x: 7, y: 1 });
      await settle();

      expect(fogAt(1, 1)).toBe('remembered');
      expect(entities('enemy')).toEqual([]);
      expect(entities('gem')).toEqual([{ x: '2', y: '1' }]);
      expect(fixture.nativeElement.querySelector('.gem').classList).toContain('remembered');
    });

    it('forgets what was seen when the layout changes', async () => {
      fixture.componentRef.setInput('hero', { x: 7, y: 1 });
      await settle();
      fixture.componentRef.setInput('layout', { ...CORRIDOR, id: 'other' });
      await settle();

      expect(fogAt(1, 1)).toBe('hidden');
    });

    it('shows the whole maze and every enemy when the fog is off', async () => {
      fixture.componentRef.setInput('enemies', [{ x: 7, y: 1 }]);
      fixture.componentRef.setInput('fog', false);
      await settle();

      expect(fogAt(7, 1)).toBe('visible');
      expect(entities('enemy')).toEqual([{ x: '7', y: '1' }]);
    });
  });

  describe('camera, torchlight and restarts', () => {
    const facing = () => fixture.nativeElement.querySelector('.entity.hero').getAttribute('data-facing');

    it('faces the player again at turn 0, when the game is restarted', async () => {
      fixture.componentRef.setInput('turn', 1);
      fixture.componentRef.setInput('hero', { x: 1, y: 2 });
      await settle();
      fixture.componentRef.setInput('turn', 2);
      fixture.componentRef.setInput('hero', { x: 1, y: 1 });
      await settle();
      expect(facing()).toBe('UP');

      // Restarted: on the entrance, at turn 0 again.
      fixture.componentRef.setInput('turn', 0);
      await settle();
      expect(facing()).toBe('DOWN');
    });

    it('puts him and the camera in place at once after a jump, and slides them for a step', async () => {
      const viewport = () => fixture.nativeElement.querySelector('.viewport') as HTMLElement;
      fixture.componentRef.setInput('hero', { x: 2, y: 1 });
      await settle();
      expect(viewport().classList).not.toContain('jumped');
      fixture.componentRef.setInput('hero', { x: 1, y: 2 });
      await settle();
      expect(viewport().classList).toContain('jumped');
    });

    it('forgets what he had seen when the game restarts (turn 0)', async () => {
      const remembered = () => fixture.nativeElement.querySelectorAll('.cell[data-fog="remembered"]').length;
      fixture.componentRef.setInput('layout', {
        id: 'corridor', width: 12, height: 3,
        cells: [Array(12).fill('WALL'), ['WALL', 'ENTRANCE', ...Array(9).fill('FLOOR'), 'WALL'], Array(12).fill('WALL')],
      });
      fixture.componentRef.setInput('turn', 0);
      fixture.componentRef.setInput('hero', { x: 1, y: 1 });
      await settle();
      // He walks to the far end: the start of the corridor is behind him, remembered.
      fixture.componentRef.setInput('turn', 9);
      fixture.componentRef.setInput('hero', { x: 10, y: 1 });
      await settle();
      expect(remembered()).toBeGreaterThan(0);

      fixture.componentRef.setInput('turn', 0);
      fixture.componentRef.setInput('hero', { x: 1, y: 1 });
      await settle();
      expect(remembered()).toBe(0);
    });

    it('draws his torchlight round him while there is fog, and not without it', async () => {
      const light = () => fixture.nativeElement.querySelector('.torchlight') as HTMLElement | null;
      expect(light()?.style.getPropertyValue('--x')).toBe('1');
      fixture.componentRef.setInput('fog', false);
      await settle();
      expect(light()).toBeNull();
    });

    it('lights the exits he has seen, and draws the enemies he can see as ghost sprites', async () => {
      fixture.componentRef.setInput('enemies', [{ x: 2, y: 1 }]);
      await settle();
      const exits = fixture.nativeElement.querySelectorAll('.exit-light') as NodeListOf<HTMLElement>;
      expect(Array.from(exits).map((e) => [e.style.getPropertyValue('--x'), e.style.getPropertyValue('--y')])).toEqual([
        ['3', '1'],
      ]);
      expect(fixture.nativeElement.querySelectorAll('.entity.sprite.enemy').length).toBe(1);
    });
  });
});
