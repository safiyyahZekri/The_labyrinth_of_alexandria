import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MazeDeathSceneComponent } from './maze-death-scene.component';

describe('MazeDeathSceneComponent', () => {
  let fixture: ComponentFixture<MazeDeathSceneComponent>;

  async function render(cause?: 'WELL' | 'ENEMY'): Promise<HTMLElement> {
    if (cause) {
      fixture.componentRef.setInput('cause', cause);
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MazeDeathSceneComponent] }).compileComponents();
    fixture = TestBed.createComponent(MazeDeathSceneComponent);
  });

  it('is decoration only, hidden from screen readers', async () => {
    const el = await render();
    expect(el.querySelector('.maze-scene')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('opens more eyes in the dark all round at the end, in both endings', async () => {
    for (const cause of ['ENEMY', 'WELL'] as const) {
      const el = await render(cause);
      const watchers = el.querySelectorAll<HTMLElement>('.watcher');
      expect(watchers.length).toBe(8);
      expect(watchers[0].style.getPropertyValue('--delay')).toBe('6.6s');
    }
  });

  it('in escape mode (a win) has him make it: no enemies, no well, no eyes', async () => {
    fixture.componentRef.setInput('escape', true);
    const el = await render('WELL');
    const scene = el.querySelector('.maze-scene')!;
    expect(scene.classList).toContain('escape');
    expect(scene.classList).not.toContain('well');
    expect(el.querySelector('.hero-cell .hero')).not.toBeNull();
    expect(el.querySelector('.exit-light')).not.toBeNull();
    expect(el.querySelector('.enemy-sprite')).toBeNull();
    expect(el.querySelector('.well-hole')).toBeNull();
    expect(el.querySelector('.watcher')).toBeNull();
  });

  it('runs the hero through the maze towards the exit', async () => {
    const el = await render();
    expect(el.querySelector('.hero-cell .hero')).not.toBeNull();
    expect(el.querySelector('.exit-light')).not.toBeNull();
  });

  it('kills him with enemies by default: three of them corner him', async () => {
    const el = await render();
    expect(el.querySelector('.maze-scene')!.classList).toContain('enemy');
    for (const who of ['blocker', 'chaser', 'lurker']) {
      expect(el.querySelectorAll(`.${who} .enemy-sprite`).length).toBe(2); // the body and its eyes over the dark
    }
    expect(el.querySelector('.well-hole')).toBeNull();
  });

  it('startles him into a well when a well took his last life: one enemy, no chase', async () => {
    const el = await render('WELL');
    expect(el.querySelector('.maze-scene')!.classList).toContain('well');
    expect(el.querySelector('.well-hole')).not.toBeNull();
    expect(el.querySelectorAll('.blocker .enemy-sprite').length).toBe(2);
    expect(el.querySelector('.chaser')).toBeNull();
    expect(el.querySelector('.lurker')).toBeNull();
  });
});
