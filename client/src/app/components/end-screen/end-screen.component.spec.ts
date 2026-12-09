import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EndOutcome, EndScreenComponent } from './end-screen.component';

describe('EndScreenComponent', () => {
  let component: EndScreenComponent;
  let fixture: ComponentFixture<EndScreenComponent>;

  async function render(outcome: EndOutcome): Promise<HTMLElement> {
    fixture.componentRef.setInput('outcome', outcome);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  let played: string[];
  const originalAudio = globalThis.Audio;

  beforeEach(async () => {
    // Replace the browser's Audio so tests never make real sound.
    played = [];
    class FakeAudio {
      volume = 1;
      constructor(src: string) {
        played.push(src);
      }
      play(): Promise<void> {
        return Promise.resolve();
      }
    }
    (globalThis as { Audio: unknown }).Audio = FakeAudio;

    await TestBed.configureTestingModule({
      imports: [EndScreenComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EndScreenComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    (globalThis as { Audio: unknown }).Audio = originalAudio;
  });

  it('plays the end sound when it appears', async () => {
    await render('WON');

    expect(played).toEqual(['sounds/end-screen.mp3']);
  });

  it('should create', async () => {
    await render('LOST');
    expect(component).toBeTruthy();
  });

  it('shows "You Lost" and "Try again" after a loss', async () => {
    const el = await render('LOST');

    expect(el.querySelector('.message')?.textContent).toContain('You Lost');
    expect(el.querySelector('.btn')?.textContent).toContain('Try again');
  });

  it('shows "You Won" and "Restart" after a win', async () => {
    const el = await render('WON');

    expect(el.querySelector('.message')?.textContent).toContain('You Won');
    expect(el.querySelector('.btn')?.textContent).toContain('Restart');
  });

  it('emits restart and quit when the buttons are clicked', async () => {
    const el = await render('LOST');
    let restarted = false;
    let quit = false;
    component.restart.subscribe(() => (restarted = true));
    component.quit.subscribe(() => (quit = true));

    const [restartBtn, quitBtn] = Array.from(el.querySelectorAll<HTMLButtonElement>('.btn'));
    restartBtn.click();
    quitBtn.click();

    expect(restarted).toBe(true);
    expect(quit).toBe(true);
  });
});