import { describe, expect, it } from 'vitest';

import { ApiError } from '../../shared/api/errors';
import { describeDeckError } from './formErrors';

describe('describeDeckError', () => {
  it('gives no messages when there is no error', () => {
    expect(describeDeckError(null)).toEqual({});
  });

  it('puts a 409 answer under the title field', () => {
    const error = new ApiError(409, 'You already have a deck with this title');

    expect(describeDeckError(error)).toEqual({ title: 'You already have a deck with this title' });
  });

  it('puts a 422 answer under the fields that it names', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'title', message: 'Title is empty' },
      { field: 'description', message: 'Description is too long' },
    ]);

    expect(describeDeckError(error)).toEqual({
      title: 'Title is empty',
      description: 'Description is too long',
    });
  });

  it('keeps the first message of a field', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'title', message: 'first' },
      { field: 'title', message: 'second' },
    ]);

    expect(describeDeckError(error)).toEqual({ title: 'first' });
  });

  it('shows a 422 answer for an unknown field in the whole form', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'color', message: 'Not allowed' },
    ]);

    expect(describeDeckError(error)).toEqual({ general: 'The request is not valid' });
  });

  it.each([0, 401, 500])('shows the message of the status %i in the whole form', (status) => {
    expect(describeDeckError(new ApiError(status, 'Failed'))).toEqual({ general: 'Failed' });
  });

  it('shows a fixed text for an error that is not an ApiError', () => {
    expect(describeDeckError(new Error('boom'))).toEqual({
      general: 'Something went wrong. Please try again.',
    });
  });
});
