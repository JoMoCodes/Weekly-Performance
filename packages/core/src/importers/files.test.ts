import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanSqueeze } from './clean';
import { pathText } from './files';

describe('cleanSqueeze', () => {
  it('turns nothing into empty text and squeezes the rest', () => {
    expect(cleanSqueeze(null)).toBe('');
    expect(cleanSqueeze(undefined)).toBe('');
    expect(cleanSqueeze('  a   b ')).toBe('a b');
  });
});

describe('pathText', () => {
  it('tidies a path without making it absolute', () => {
    // Slashes follow the computer: forward on Linux and Mac, back on Windows, as in the old app.
    expect(pathText('./a//b/')).toBe(join('a', 'b'));
    expect(pathText('nowhere/missing.csv')).toBe(join('nowhere', 'missing.csv'));
  });
});
