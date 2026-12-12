import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameEvent, GameStatus, Hud } from '../../models';
import { GEM_TILE } from '../maze-board/maze-tiles';
import { HudComponent, compassPoint, dangerFor, formatElapsed } from './hud.component';

const BASE_HUD: Hud = {
  lives: 3,
  position: { x: 2, y: 5 },
  turn: 7,
  bearingDegrees: 90,
  gemsCollected: 2,
  level: 'MEDIUM',
};

function createHud(
  overrides: Partial<Hud> = {},
  status: GameStatus = 'IN_PROGRESS',
  elapsedMillis = 0,
): ComponentFixture<HudComponent> {
  const fixture = TestBed.createComponent(HudComponent);
  fixture.componentRef.setInput('hud', { ...BASE_HUD, ...overrides });
  fixture.componentRef.setInput('status', status);
  fixture.componentRef.setInput('elapsedMillis', elapsedMillis);
  fixture.detectChanges();
  return fixture;
}

function update(fixture: ComponentFixture<HudComponent>, inputs: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
}

const root = (f: ComponentFixture<HudComponent>) => f.nativeElement as HTMLElement;
const text = (f: ComponentFixture<HudComponent>, selector: string) =>
  root(f).querySelector(selector)?.textContent?.trim() ?? null;
const button = (f: ComponentFixture<HudComponent>, name: string) =>
  root(f).querySelector<HTMLButtonElement>(`button.${name}`);
const isFlashing = (f: ComponentFixture<HudComponent>) =>
  root(f).querySelector('.hud')!.classList.contains('flash');

describe('HudComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HudComponent] }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('values', () => {
    it('shows lives, position, turn, gems and level', () => {
      const fixture = createHud();

      expect(root(fixture).querySelectorAll('.heart.full').length).toBe(3);
      expect(text(fixture, '.position .value')).toBe('(2, 5)');
      expect(text(fixture, '.turn .value')).toBe('7');
      expect(text(fixture, '.gems .value')).toBe('2');
      expect(text(fixture, '.level .value')).toBe('MEDIUM');
    });

    it('shows the same gem tile as the board next to the gem count', () => {
      const icon = root(createHud()).querySelector('.gems .gem-icon') as HTMLElement;

      expect(icon.style.getPropertyValue('--tile-col')).toBe(String(GEM_TILE.col));
      expect(icon.style.getPropertyValue('--tile-row')).toBe(String(GEM_TILE.row));
    });

    it('always draws 5 hearts: red for each life left, dark for each one lost', () => {
      for (const lives of [0, 1, 3, 5]) {
        const fixture = createHud({ lives });
        expect(root(fixture).querySelectorAll('.heart').length).toBe(5);
        expect(root(fixture).querySelectorAll('.heart.full').length).toBe(lives);
      }
    });

    it('never lights hearts for a negative number of lives, nor more than 5', () => {
      expect(root(createHud({ lives: -1 })).querySelectorAll('.heart.full').length).toBe(0);
      expect(root(createHud({ lives: 7 })).querySelectorAll('.heart.full').length).toBe(5);
    });

    it('does not write the number of lives, only draws it', () => {
      expect(root(createHud()).querySelector('.lives')!.textContent!.trim()).toBe('');
    });

    it('makes the last red heart the one that beats, and none at 0 lives', () => {
      const hearts = root(createHud({ lives: 3 })).querySelectorAll('.heart');
      expect(hearts[2].classList.contains('current')).toBe(true);
      expect(root(createHud({ lives: 3 })).querySelectorAll('.heart.current').length).toBe(1);
      expect(root(createHud({ lives: 0 })).querySelectorAll('.heart.current').length).toBe(0);
    });

    it('lets the heart beat faster the fewer lives are left, and stop at none', () => {
      const danger = (lives: number) =>
        root(createHud({ lives })).querySelector('.lives')!.getAttribute('data-danger');
      expect(danger(5)).toBe('calm');
      expect(danger(4)).toBe('calm');
      expect(danger(3)).toBe('uneasy');
      expect(danger(2)).toBe('uneasy');
      expect(danger(1)).toBe('critical');
      expect(danger(0)).toBe('dead');
    });

    it('shows the level as a badge the CSS can colour', () => {
      const badge = root(createHud({ level: 'HARD' })).querySelector('.level .badge')!;
      expect(badge.getAttribute('data-level')).toBe('HARD');
    });

    it('tells screen readers how many lives are left', () => {
      const fixture = createHud({ lives: 2 });
      expect(root(fixture).querySelector('.lives')!.getAttribute('aria-label')).toBe('2 lives left');
    });

    it('follows new values from the server', () => {
      const fixture = createHud();
      update(fixture, {
        hud: { ...BASE_HUD, turn: 8, position: { x: 3, y: 5 }, gemsCollected: 3, level: 'HARD' },
      });

      expect(text(fixture, '.turn .value')).toBe('8');
      expect(text(fixture, '.position .value')).toBe('(3, 5)');
      expect(text(fixture, '.gems .value')).toBe('3');
      expect(text(fixture, '.level .value')).toBe('HARD');
    });
  });

  describe('compass', () => {
    it('rotates the arrow by the bearing', () => {
      const fixture = createHud({ bearingDegrees: 135 });
      const arrow = root(fixture).querySelector<HTMLElement>('.arrow')!;
      expect(arrow.style.transform).toBe('rotate(135deg)');
    });

    it('names the compass point and shows the rounded angle', () => {
      const fixture = createHud({ bearingDegrees: 90 });
      expect(text(fixture, '.compass .value')).toBe('E (90°)');

      update(fixture, { hud: { ...BASE_HUD, bearingDegrees: 225.4 } });
      expect(text(fixture, '.compass .value')).toBe('SW (225°)');
    });

    it('describes the nearest exit for screen readers', () => {
      const fixture = createHud({ bearingDegrees: 0 });
      expect(root(fixture).querySelector('.compass')!.getAttribute('aria-label')).toBe(
        'Nearest exit: N (0°)',
      );
    });
  });

  describe('elapsed time', () => {
    it('shows the elapsed time from the server', () => {
      expect(text(createHud({}, 'IN_PROGRESS', 0), '.time .value')).toBe('0:00');
      expect(text(createHud({}, 'PAUSED', 65_000), '.time .value')).toBe('1:05');
      expect(text(createHud({}, 'WON', 3_725_000), '.time .value')).toBe('1:02:05');
    });

    it('keeps ticking while the game is running', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 1_000);
      expect(text(fixture, '.time .value')).toBe('0:01');

      vi.advanceTimersByTime(3_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:04');
    });

    it('goes back to the server value when a new one arrives, then ticks on from there', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 1_000);
      vi.advanceTimersByTime(2_000);
      fixture.detectChanges();

      update(fixture, { elapsedMillis: 10_000 });
      expect(text(fixture, '.time .value')).toBe('0:10');

      vi.advanceTimersByTime(1_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:11');
    });

    it('starts again from 0 on a restart at the very start of a game, when the server sends 0 again', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 0);
      vi.advanceTimersByTime(5_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:05');

      // Restarted: the same 0 from the server, but fresh HUD values.
      update(fixture, { elapsedMillis: 0, hud: { ...BASE_HUD, turn: 0 } });
      expect(text(fixture, '.time .value')).toBe('0:00');
    });

    it('starts again from 0 as soon as the restarted game arrives, before its HUD values', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 0);
      vi.advanceTimersByTime(7_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:07');

      // The restarted game's state: the same 0, new (empty) events; the HUD values come later.
      update(fixture, { elapsedMillis: 0, events: [] });
      expect(text(fixture, '.time .value')).toBe('0:00');
    });

    it('does not tick while the game is paused', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'PAUSED', 5_000);

      vi.advanceTimersByTime(10_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:05');
    });

    it('stops ticking when the game becomes paused', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 1_000);
      vi.advanceTimersByTime(2_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:03');

      update(fixture, { status: 'PAUSED', elapsedMillis: 3_000 });
      vi.advanceTimersByTime(10_000);
      fixture.detectChanges();
      expect(text(fixture, '.time .value')).toBe('0:03');
    });

    it('does not tick after the game is won or lost', () => {
      vi.useFakeTimers();
      for (const status of ['WON', 'LOST'] as const) {
        const fixture = createHud({}, status, 42_000);
        vi.advanceTimersByTime(10_000);
        fixture.detectChanges();
        expect(text(fixture, '.time .value')).toBe('0:42');
      }
    });

    it('stops its clock when the component is destroyed', () => {
      vi.useFakeTimers();
      const fixture = createHud({}, 'IN_PROGRESS', 1_000);
      const component = fixture.componentInstance as unknown as { displayedMillis: () => number };
      fixture.destroy();
      const frozenAt = component.displayedMillis();

      vi.advanceTimersByTime(5_000);
      expect(component.displayedMillis()).toBe(frozenAt);
    });
  });

  describe('buttons and status', () => {
    it('offers Pause and Restart while the game is running', () => {
      const fixture = createHud({}, 'IN_PROGRESS');
      expect(button(fixture, 'pause')).not.toBeNull();
      expect(button(fixture, 'resume')).toBeNull();
      expect(button(fixture, 'restart')).not.toBeNull();
      expect(text(fixture, '.status')).toBe('Playing');
    });

    it('offers Resume and Restart while the game is paused', () => {
      const fixture = createHud({}, 'PAUSED');
      expect(button(fixture, 'pause')).toBeNull();
      expect(button(fixture, 'resume')).not.toBeNull();
      expect(button(fixture, 'restart')).not.toBeNull();
      expect(text(fixture, '.status')).toBe('Paused');
      expect(root(fixture).querySelector('.status')!.classList.contains('paused')).toBe(true);
    });

    it('offers only Restart once the game is won or lost', () => {
      const won = createHud({}, 'WON');
      expect(button(won, 'pause')).toBeNull();
      expect(button(won, 'resume')).toBeNull();
      expect(button(won, 'restart')).not.toBeNull();
      expect(text(won, '.status')).toBe('You escaped!');

      const lost = createHud({}, 'LOST');
      expect(button(lost, 'pause')).toBeNull();
      expect(button(lost, 'resume')).toBeNull();
      expect(button(lost, 'restart')).not.toBeNull();
      expect(text(lost, '.status')).toBe('Game over');
    });

    it('swaps Pause for Resume when the status changes', () => {
      const fixture = createHud({}, 'IN_PROGRESS');
      update(fixture, { status: 'PAUSED' });
      expect(button(fixture, 'pause')).toBeNull();
      expect(button(fixture, 'resume')).not.toBeNull();
    });

    it('emits pauseClicked when Pause is clicked', () => {
      const fixture = createHud({}, 'IN_PROGRESS');
      const spy = vi.fn();
      fixture.componentInstance.pauseClicked.subscribe(spy);

      button(fixture, 'pause')!.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('emits resumeClicked when Resume is clicked', () => {
      const fixture = createHud({}, 'PAUSED');
      const spy = vi.fn();
      fixture.componentInstance.resumeClicked.subscribe(spy);

      button(fixture, 'resume')!.click();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('emits restartClicked when Restart is clicked, in every status', () => {
      for (const status of ['IN_PROGRESS', 'PAUSED', 'WON', 'LOST'] as const) {
        const fixture = createHud({}, status);
        const spy = vi.fn();
        fixture.componentInstance.restartClicked.subscribe(spy);

        button(fixture, 'restart')!.click();
        expect(spy).toHaveBeenCalledTimes(1);
      }
    });

    it('asks before quitting, and quits only when the player confirms', () => {
      for (const status of ['IN_PROGRESS', 'PAUSED', 'WON', 'LOST'] as const) {
        const fixture = createHud({}, status);
        const spy = vi.fn();
        fixture.componentInstance.quitClicked.subscribe(spy);

        button(fixture, 'quit')!.click();
        fixture.detectChanges();
        expect(text(fixture, '.question')).toBe('Quit this game?');
        expect(spy).not.toHaveBeenCalled();

        button(fixture, 'yes')!.click();
        fixture.detectChanges();
        expect(spy).toHaveBeenCalledTimes(1);
        expect(root(fixture).querySelector('.confirm')).toBeNull();
      }
    });

    it('goes back to the buttons when the player chooses to stay', () => {
      const fixture = createHud({}, 'IN_PROGRESS');
      const spy = vi.fn();
      fixture.componentInstance.quitClicked.subscribe(spy);

      button(fixture, 'quit')!.click();
      fixture.detectChanges();
      button(fixture, 'no')!.click();
      fixture.detectChanges();

      expect(spy).not.toHaveBeenCalled();
      expect(root(fixture).querySelector('.confirm')).toBeNull();
      expect(button(fixture, 'pause')).not.toBeNull();
    });

    it('does not change the status by itself when a button is clicked', () => {
      const fixture = createHud({}, 'IN_PROGRESS');
      button(fixture, 'pause')!.click();
      fixture.detectChanges();
      expect(text(fixture, '.status')).toBe('Playing');
    });
  });

  describe('life lost flash', () => {
    const lifeLost = (turnNumber: number, livesLeft: number): GameEvent => ({
      type: 'LifeLost',
      turnNumber,
      cause: 'WELL',
      livesLeft,
    });
    const heroMoved = (turnNumber: number): GameEvent => ({
      type: 'HeroMoved',
      turnNumber,
      from: { x: 1, y: 1 },
      to: { x: 2, y: 1 },
    });
    const gemCollected = (turnNumber: number): GameEvent => ({
      type: 'GemCollected',
      turnNumber,
      position: { x: 2, y: 1 },
      lives: 4,
    });

    it('flashes when the events of a turn contain LifeLost, and stops after a moment', () => {
      vi.useFakeTimers();
      const fixture = createHud();
      expect(isFlashing(fixture)).toBe(false);

      update(fixture, { events: [heroMoved(8), lifeLost(8, 2)] });
      expect(isFlashing(fixture)).toBe(true);

      vi.advanceTimersByTime(600);
      fixture.detectChanges();
      expect(isFlashing(fixture)).toBe(false);
    });

    it('does not flash for turns without LifeLost', () => {
      const fixture = createHud();
      update(fixture, { events: [heroMoved(8)] });
      expect(isFlashing(fixture)).toBe(false);

      update(fixture, { events: [heroMoved(9), gemCollected(9)] });
      expect(isFlashing(fixture)).toBe(false);
    });

    it('does not flash for an empty event list (start, pause, resume, restart)', () => {
      const fixture = createHud();
      update(fixture, { events: [] });
      expect(isFlashing(fixture)).toBe(false);
    });

    it('starts the flash again when another life is lost during a flash', () => {
      vi.useFakeTimers();
      const fixture = createHud();

      update(fixture, { events: [lifeLost(8, 2)] });
      vi.advanceTimersByTime(300);
      update(fixture, { events: [lifeLost(9, 1)] });

      vi.advanceTimersByTime(300);
      fixture.detectChanges();
      expect(isFlashing(fixture)).toBe(true);

      vi.advanceTimersByTime(300);
      fixture.detectChanges();
      expect(isFlashing(fixture)).toBe(false);
    });

    it('cancels a pending flash when the component is destroyed', () => {
      vi.useFakeTimers();
      const fixture = createHud();
      update(fixture, { events: [lifeLost(8, 2)] });
      const clear = vi.spyOn(globalThis, 'clearTimeout');

      fixture.destroy();
      expect(clear).toHaveBeenCalled();
    });
  });
});

describe('formatElapsed', () => {
  it('formats minutes and seconds', () => {
    expect(formatElapsed(0)).toBe('0:00');
    expect(formatElapsed(999)).toBe('0:00');
    expect(formatElapsed(1_000)).toBe('0:01');
    expect(formatElapsed(59_999)).toBe('0:59');
    expect(formatElapsed(60_000)).toBe('1:00');
    expect(formatElapsed(754_000)).toBe('12:34');
  });

  it('adds hours from one hour on', () => {
    expect(formatElapsed(3_599_000)).toBe('59:59');
    expect(formatElapsed(3_600_000)).toBe('1:00:00');
    expect(formatElapsed(36_000_000 + 61_000)).toBe('10:01:01');
  });

  it('shows 0:00 for values that make no sense', () => {
    expect(formatElapsed(-5_000)).toBe('0:00');
    expect(formatElapsed(Number.NaN)).toBe('0:00');
    expect(formatElapsed(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('compassPoint', () => {
  it.each([
    [0, 'N'],
    [22, 'N'],
    [23, 'NE'],
    [90, 'E'],
    [135, 'SE'],
    [180, 'S'],
    [270, 'W'],
    [315, 'NW'],
    [350, 'N'],
    [360, 'N'],
  ])('names %d degrees as %s', (degrees, expected) => {
    expect(compassPoint(degrees)).toBe(expected);
  });

  it('wraps bearings outside 0-360', () => {
    expect(compassPoint(-90)).toBe('W');
    expect(compassPoint(450)).toBe('E');
  });
});

describe('HudComponent animations and icons', () => {
  const lifeLost: GameEvent = { type: 'LifeLost', turnNumber: 4, cause: 'ENEMY', livesLeft: 2 };
  const gem: GameEvent = { type: 'GemCollected', turnNumber: 4, position: { x: 1, y: 1 }, lives: 4 };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HudComponent] }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  function make(lives: number, events: GameEvent[] = [], status: GameStatus = 'IN_PROGRESS') {
    const fixture = TestBed.createComponent(HudComponent);
    fixture.componentRef.setInput('hud', { ...BASE_HUD, lives });
    fixture.componentRef.setInput('events', events);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
    return fixture;
  }

  const el = (f: ComponentFixture<HudComponent>) => f.nativeElement as HTMLElement;

  it('shakes the heart that just went dark while a life-lost flash runs', () => {
    vi.useFakeTimers();
    const fixture = make(2, [lifeLost]);
    const hearts = el(fixture).querySelectorAll('.heart');

    expect(hearts[2].classList.contains('lost')).toBe(true);
    expect(hearts[2].classList.contains('full')).toBe(false);
    expect(el(fixture).querySelectorAll('.heart.lost').length).toBe(1);

    vi.advanceTimersByTime(600);
    fixture.detectChanges();
    expect(el(fixture).querySelectorAll('.heart.lost').length).toBe(0);
  });

  it('pops the heart that just lit up when a gem is collected', () => {
    vi.useFakeTimers();
    const fixture = make(4, [gem]);

    expect(el(fixture).querySelector('.hud')!.classList.contains('pop')).toBe(true);
    expect(el(fixture).querySelectorAll('.heart')[3].classList.contains('gained')).toBe(true);

    vi.advanceTimersByTime(600);
    fixture.detectChanges();
    expect(el(fixture).querySelector('.hud')!.classList.contains('pop')).toBe(false);
  });

  it('does not pop for a turn without a gem', () => {
    const fixture = make(3, [lifeLost]);
    expect(el(fixture).querySelector('.hud')!.classList.contains('pop')).toBe(false);
  });

  it('gives every icon button a name for screen readers and a tooltip', () => {
    for (const status of ['IN_PROGRESS', 'PAUSED'] as const) {
      const buttons = el(make(3, [], status)).querySelectorAll('button');
      for (const b of Array.from(buttons)) {
        expect(b.getAttribute('aria-label')).toBeTruthy();
        expect(b.getAttribute('title')).toBeTruthy();
      }
    }
  });
});

describe('dangerFor', () => {
  it.each([
    [7, 'calm'],
    [5, 'calm'],
    [4, 'calm'],
    [3, 'uneasy'],
    [2, 'uneasy'],
    [1, 'critical'],
    [0, 'dead'],
    [-2, 'dead'],
  ])('gives %d lives a %s heart', (lives, expected) => {
    expect(dangerFor(lives)).toBe(expected);
  });
});

describe('HudComponent overlay layout (over a full-window board)', () => {
  function createOverlay(overrides: Partial<Hud> = {}): ComponentFixture<HudComponent> {
    const fixture = TestBed.createComponent(HudComponent);
    fixture.componentRef.setInput('layout', 'overlay');
    fixture.componentRef.setInput('hud', { ...BASE_HUD, ...overrides });
    fixture.componentRef.setInput('elapsedMillis', 65_000);
    fixture.detectChanges();
    return fixture;
  }

  it('puts the compass and the position top middle, and the time top right', () => {
    const f = createOverlay();
    expect(root(f).querySelector('.top-middle .compass .arrow')?.getAttribute('style')).toContain('rotate(90deg)');
    expect(text(f, '.top-middle .position')).toBe('(2, 5)');
    expect(text(f, '.top-right .time')).toBe('1:05');
  });

  it('shows the turn and the difficulty under the time', () => {
    const f = createOverlay({ turn: 12, level: 'HARD' });
    expect(text(f, '.top-right .turn .value')).toBe('12');
    expect(text(f, '.top-right .level .badge')).toBe('HARD');
    expect(root(f).querySelector('.top-right .badge')?.getAttribute('data-level')).toBe('HARD');
  });

  it('puts the lives and, to their right, the gems collected bottom middle', () => {
    const f = createOverlay({ lives: 2, gemsCollected: 4 });
    const bottom = root(f).querySelector('.bottom-middle')!;
    expect(bottom.querySelectorAll('.heart.full').length).toBe(2);
    expect(bottom.querySelectorAll('.heart').length).toBe(5);
    expect(Array.from(bottom.children).map((c) => c.className)).toEqual(['lives', 'gems']);
    expect(text(f, '.bottom-middle .gems .value')).toBe('4');
  });

  it('keeps Pause, Restart and Quit (which asks first), and no panel', () => {
    const f = createOverlay();
    expect(root(f).querySelector('.hud')).toBeNull();
    expect(button(f, 'pause')).not.toBeNull();
    expect(button(f, 'restart')).not.toBeNull();
    button(f, 'quit')!.click();
    f.detectChanges();
    expect(root(f).querySelector('.top-left .confirm')).not.toBeNull();
  });
});

describe('HudComponent overlay: the screen edges pulse for what happened', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function overlay(lives: number): ComponentFixture<HudComponent> {
    const fixture = TestBed.createComponent(HudComponent);
    fixture.componentRef.setInput('layout', 'overlay');
    fixture.componentRef.setInput('hud', { ...BASE_HUD, lives });
    fixture.detectChanges();
    return fixture;
  }
  const pulse = (f: ComponentFixture<HudComponent>) => root(f).querySelector('.pulse')?.getAttribute('data-kind') ?? null;

  it('pulses red when a life is lost, then stops', () => {
    const f = overlay(3);
    expect(pulse(f)).toBeNull();
    update(f, { events: [{ type: 'LifeLost', turnNumber: 4, cause: 'ENEMY', livesLeft: 2 }] });
    expect(pulse(f)).toBe('hurt');
    vi.advanceTimersByTime(700);
    f.detectChanges();
    expect(pulse(f)).toBeNull();
  });

  it('pulses light blue for a gem that gave a life, green for one that could not (lives full)', () => {
    const f = overlay(3);
    update(f, { events: [{ type: 'GemCollected', turnNumber: 4, position: { x: 1, y: 1 }, lives: 4 }] });
    expect(pulse(f)).toBe('life');

    const full = overlay(5);
    update(full, { events: [{ type: 'GemCollected', turnNumber: 4, position: { x: 1, y: 1 }, lives: 5 }] });
    expect(pulse(full)).toBe('gem');
  });
});
