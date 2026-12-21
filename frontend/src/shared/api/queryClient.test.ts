import { describe, expect, it } from 'vitest';

import { ApiError } from './errors';
import { shouldRetry } from './queryClient';

describe('shouldRetry', () => {
  it.each([400, 401, 404, 409, 422])('does not repeat a query that fails with %i', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'No'))).toBe(false);
  });

  it.each([0, 500, 502])('repeats a query that fails with the status %i', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'Failed'))).toBe(true);
  });

  it('repeats a query that fails with an error that is not an ApiError', () => {
    expect(shouldRetry(0, new Error('Unexpected'))).toBe(true);
  });

  it('stops after two repeats', () => {
    const error = new ApiError(500, 'Failed');

    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });
});
