import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { SOUND_KEY } from './menu-music';
import { MenuMusicService } from './menu-music.service';

@Component({ template: '' })
class BlankPage {}

describe('MenuMusicService', () => {
  let play: ReturnType<typeof vi.spyOn>;
  let pause: ReturnType<typeof vi.spyOn>;
  let router: Router;

  beforeEach(() => {
    vi.useFakeTimers();
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: BlankPage },
          { path: 'mazes', component: BlankPage },
          { path: 'game/:id', component: BlankPage },
          { path: 'intro', component: BlankPage },
        ]),
      ],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.removeItem(SOUND_KEY);
  });

  /** Goes to a page, and lets the music's promises and fades run. */
  async function go(url: string): Promise<void> {
    await router.navigateByUrl(url);
    await vi.runAllTimersAsync();
  }

  it('starts at the first click and keeps playing from the start screen to the maze browser', async () => {
    const music = TestBed.inject(MenuMusicService);
    await go('/');
    music.wake(new Event('pointerdown'));
    await vi.runAllTimersAsync();
    expect(play).toHaveBeenCalledTimes(1);

    await go('/mazes');
    expect(play).toHaveBeenCalledTimes(1);
    expect(pause).not.toHaveBeenCalled();
  });

  it('fades out on the game page, does not wake there, and comes back on a menu page', async () => {
    const music = TestBed.inject(MenuMusicService);
    await go('/mazes');
    music.wake(new Event('pointerdown'));
    await vi.runAllTimersAsync();

    await go('/game/42');
    expect(pause).toHaveBeenCalled();
    music.wake(new Event('keydown'));
    await vi.runAllTimersAsync();
    expect(play).toHaveBeenCalledTimes(1);

    await go('/');
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('leaves the intro to the dungeon ambience', async () => {
    const music = TestBed.inject(MenuMusicService);
    await go('/');
    music.wake(new Event('pointerdown'));
    await vi.runAllTimersAsync();

    await go('/intro');
    expect(pause).toHaveBeenCalled();

    await go('/mazes');
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('has music on by default and remembers turning it off and on', async () => {
    const music = TestBed.inject(MenuMusicService);
    await go('/');
    expect(music.soundOn()).toBe(true);

    const playsBefore = play.mock.calls.length;

    music.toggle();
    await vi.runAllTimersAsync();
    expect(music.soundOn()).toBe(false);
    expect(localStorage.getItem(SOUND_KEY)).toBe('off');
    expect(pause).toHaveBeenCalled();
    music.wake(new Event('pointerdown'));
    await vi.runAllTimersAsync();
    expect(play).toHaveBeenCalledTimes(playsBefore);

    music.toggle();
    await vi.runAllTimersAsync();
    expect(localStorage.getItem(SOUND_KEY)).toBe('on');
    expect(play).toHaveBeenCalledTimes(playsBefore + 1);
  });
});
