import { afterEach, describe, expect, it, vi } from 'vitest';

import { deleteToken, readToken, saveToken } from './tokenStorage';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('tokenStorage', () => {
  it('saves a token under the key engram.token and reads it back', () => {
    saveToken('abc');

    expect(localStorage.getItem('engram.token')).toBe('abc');
    expect(readToken()).toBe('abc');
  });

  it('reads null when no token is saved', () => {
    expect(readToken()).toBeNull();
  });

  it('deletes the token', () => {
    saveToken('abc');

    deleteToken();

    expect(readToken()).toBeNull();
  });

  it('does not fail when the browser refuses to save', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('The storage is not available');
    });

    expect(() => {
      saveToken('abc');
    }).not.toThrow();
  });

  it('reads null when the browser refuses to read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('The storage is not available');
    });

    expect(readToken()).toBeNull();
  });
});
