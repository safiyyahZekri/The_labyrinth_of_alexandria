import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SOUND_KEY } from '../../services/menu-music';
import { SoundToggleComponent } from './sound-toggle.component';

describe('SoundToggleComponent', () => {
  afterEach(() => localStorage.removeItem(SOUND_KEY));

  it('shows whether the music is on, and switches it', async () => {
    TestBed.configureTestingModule({ imports: [SoundToggleComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(SoundToggleComponent);
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe('Music off');
    expect(localStorage.getItem(SOUND_KEY)).toBe('off');
  });
});
