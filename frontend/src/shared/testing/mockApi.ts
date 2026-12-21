import { afterEach, beforeEach, vi } from 'vitest';

/** Build the answer that a replaced fetch returns. */
export function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

/**
 * Replace fetch for the tests of the surrounding describe block, and set the API address.
 *
 * Call it once at the top of a describe block. The returned mock records every request, and the
 * test chooses the answers with mockResolvedValue. Everything is restored after each test.
 */
export function mockApi() {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('VITE_API_URL', 'http://api.test');
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  return fetchMock;
}
