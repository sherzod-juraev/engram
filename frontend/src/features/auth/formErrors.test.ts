import { describe, expect, it } from 'vitest';

import { ApiError } from '../../shared/api/errors';
import { describeError } from './formErrors';

describe('describeError', () => {
  it('gives no messages when there is no error', () => {
    expect(describeError(null)).toEqual({});
  });

  it('puts the message of a 409 answer under the email field', () => {
    const error = new ApiError(409, 'The email is already registered');

    expect(describeError(error)).toEqual({ email: 'The email is already registered' });
  });

  it('puts each message of a 422 answer under its field', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'email', message: 'Not an email' },
      { field: 'password', message: 'Too short' },
    ]);

    expect(describeError(error)).toEqual({ email: 'Not an email', password: 'Too short' });
  });

  it('treats the field username of the login endpoint as the email field', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'username', message: 'Field required' },
    ]);

    expect(describeError(error)).toEqual({ email: 'Field required' });
  });

  it('keeps the first message when a field has several', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'password', message: 'First' },
      { field: 'password', message: 'Second' },
    ]);

    expect(describeError(error)).toEqual({ password: 'First' });
  });

  it('puts a 422 answer about an unknown field on the whole form', () => {
    const error = new ApiError(422, 'The request is not valid', [
      { field: 'nickname', message: 'Not allowed' },
    ]);

    expect(describeError(error)).toEqual({ general: 'The request is not valid' });
  });

  it.each([
    [401, 'The email or the password is wrong'],
    [0, 'The server cannot be reached'],
    [500, 'The request failed with the status 500'],
  ])('puts the message of the answer %i on the whole form', (status, message) => {
    expect(describeError(new ApiError(status, message))).toEqual({ general: message });
  });

  it('gives a general message for an error that is not an ApiError', () => {
    expect(describeError(new Error('Unexpected'))).toEqual({
      general: 'Something went wrong. Please try again.',
    });
  });
});
