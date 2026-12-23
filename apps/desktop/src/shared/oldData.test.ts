import { describe, expect, it } from 'vitest';
import { joinWords } from './oldData';

describe('words for what came over', () => {
  it('joins a list the way a person would say it', () => {
    expect(joinWords([])).toBe('');
    expect(joinWords(['76 drivers'])).toBe('76 drivers');
    expect(joinWords(['76 drivers', '650 weekly scorecards'])).toBe(
      '76 drivers and 650 weekly scorecards',
    );
    expect(joinWords(['76 drivers', '650 weekly scorecards', '41 safety events'])).toBe(
      '76 drivers, 650 weekly scorecards and 41 safety events',
    );
  });
});
