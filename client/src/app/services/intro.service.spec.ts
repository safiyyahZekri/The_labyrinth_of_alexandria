import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { INTRO_KEY, IntroService } from './intro.service';

describe('IntroService', () => {
  afterEach(() => {
    localStorage.removeItem(INTRO_KEY);
    vi.restoreAllMocks();
  });

  it('has not been seen on a first visit', () => {
    expect(TestBed.inject(IntroService).seen()).toBe(false);
  });

  it('remembers in the browser that the intro was seen', () => {
    TestBed.inject(IntroService).markSeen();

    expect(TestBed.inject(IntroService).seen()).toBe(true);
    expect(localStorage.getItem(INTRO_KEY)).toBe('yes');
  });

  it('reads an earlier visit from the browser', () => {
    localStorage.setItem(INTRO_KEY, 'yes');

    expect(TestBed.inject(IntroService).seen()).toBe(true);
  });

  it('still remembers it for this page when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const intro = TestBed.inject(IntroService);

    intro.markSeen();

    expect(intro.seen()).toBe(true);
  });
});
