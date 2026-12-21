const TOKEN_KEY = 'engram.token';

/**
 * Keep the access token in localStorage, so that it survives a reload of the page.
 *
 * A browser may refuse the storage (for example in a strict privacy mode). Then the token is not
 * kept and the user logs in again after a reload, which is better than a broken page.
 */
export function saveToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // The storage is not available; nothing else can be done.
  }
}

/** Return the saved token, or null when there is none or the storage is not available. */
export function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Delete the saved token. */
export function deleteToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // The storage is not available, so there is no token to delete.
  }
}
