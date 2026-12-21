import { afterEach, beforeEach, vi, type Mock } from 'vitest';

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

/**
 * Make every call of the mock return a new answer with this status and body.
 *
 * mockResolvedValue would give one Response object to every call, and the body of a Response can
 * be read only once. A page that sends two requests would fail on the second.
 */
export function respondWith(fetchMock: Mock<typeof fetch>, status: number, body?: unknown): void {
  fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(status, body)));
}
