import { TestBed } from '@angular/core/testing';
import { NAME_KEY, PlayerNameService } from './player-name.service';

describe('PlayerNameService', () => {
  afterEach(() => localStorage.removeItem(NAME_KEY));

  function create(): PlayerNameService {
    return TestBed.inject(PlayerNameService);
  }

  it('has no name when none was saved', () => {
    const service = create();
    expect(service.name()).toBe('');
    expect(service.hasName()).toBe(false);
  });

  it('reads the name saved on an earlier visit', () => {
    localStorage.setItem(NAME_KEY, ' Jana ');
    const service = create();
    expect(service.name()).toBe('Jana');
    expect(service.hasName()).toBe(true);
  });

  it('saves the trimmed name for the next visits', () => {
    const service = create();
    service.set('  Adham ');
    expect(service.name()).toBe('Adham');
    expect(localStorage.getItem(NAME_KEY)).toBe('Adham');
  });

  it('forgets the name when given a blank one', () => {
    localStorage.setItem(NAME_KEY, 'Adham');
    const service = create();
    service.set('   ');
    expect(service.hasName()).toBe(false);
    expect(localStorage.getItem(NAME_KEY)).toBeNull();
  });
});
