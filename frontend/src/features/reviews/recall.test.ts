import { afterEach, describe, expect, it, vi } from 'vitest';

import { daysSince, estimateRecall } from './recall';

describe('estimateRecall', () => {
  it.each([
    [0, 1],
    [6, 0.9],
    [12, 0.81],
  ])('gives after %s days of an interval of 6 days the chance %s', (elapsed, chance) => {
    expect(estimateRecall(elapsed, 6)).toBeCloseTo(chance);
  });
});

describe('daysSince', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts parts of a day and is never below zero', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-02T12:00:00Z'));

    expect(daysSince('2027-01-01T00:00:00Z')).toBe(1.5);
    // The clock of the browser may be behind the clock of the server.
    expect(daysSince('2027-01-03T00:00:00Z')).toBe(0);
  });
});
