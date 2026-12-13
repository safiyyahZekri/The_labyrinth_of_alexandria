import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { CLICK_URL, ClickSoundService } from './click-sound.service';
import { SOUND_KEYS, SoundSettingsService } from './sound-settings.service';

@Component({ template: '' })
class BlankPage {}

describe('ClickSoundService', () => {
  let plays: string[];

  beforeEach(() => {
    plays = [];
    vi.stubGlobal(
      'Audio',
      class {
        volume = 1;
        currentTime = 0;
        constructor(private readonly src: string) {}
        play(): Promise<void> {
          plays.push(this.src);
          return Promise.resolve();
        }
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: BlankPage },
          { path: 'game/:id', component: BlankPage },
        ]),
      ],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of Object.values(SOUND_KEYS)) {
      localStorage.removeItem(key);
    }
  });

  /** Clicks on an element like the given one, and lets the sound start. */
  async function clickOn(html: string): Promise<void> {
    const box = document.createElement('div');
    box.innerHTML = html;
    TestBed.inject(ClickSoundService).onClick({ target: box.querySelector('[data-hit]') ?? box } as unknown as Event);
    await Promise.resolve();
    await Promise.resolve();
  }

  it('clicks for buttons and links, and things inside them', async () => {
    await clickOn('<button data-hit>Play</button>');
    await clickOn('<a href="/mazes" data-hit>Mazes</a>');
    await clickOn('<button><span data-hit>▶</span></button>');

    expect(plays).toEqual([CLICK_URL, CLICK_URL, CLICK_URL]);
  });

  it('stays quiet for the page itself and for disabled buttons', async () => {
    await clickOn('<p data-hit>Just text</p>');
    await clickOn('<button disabled data-hit>Wait</button>');

    expect(plays).toEqual([]);
  });

  it('follows the menu sound choice on menu pages, and the game one in a game', async () => {
    const settings = TestBed.inject(SoundSettingsService);
    settings.set('menu', false);
    await TestBed.inject(Router).navigateByUrl('/');
    await clickOn('<button data-hit>Play</button>');
    expect(plays).toEqual([]);

    await TestBed.inject(Router).navigateByUrl('/game/42');
    await clickOn('<button data-hit>Pause</button>');
    expect(plays).toEqual([CLICK_URL]);

    settings.set('game', false);
    await clickOn('<button data-hit>Pause</button>');
    expect(plays).toEqual([CLICK_URL]);
  });
});
