import { directionForKey } from './direction';

describe('directionForKey', () => {
  it('maps each arrow key to its direction', () => {
    expect(directionForKey('ArrowUp')).toBe('UP');
    expect(directionForKey('ArrowDown')).toBe('DOWN');
    expect(directionForKey('ArrowLeft')).toBe('LEFT');
    expect(directionForKey('ArrowRight')).toBe('RIGHT');
  });

  it('returns null for every other key', () => {
    expect(directionForKey('a')).toBeNull();
    expect(directionForKey('Enter')).toBeNull();
    expect(directionForKey('')).toBeNull();
  });

  it('does not mistake names of built-in object properties for keys', () => {
    expect(directionForKey('constructor')).toBeNull();
    expect(directionForKey('toString')).toBeNull();
  });
});
