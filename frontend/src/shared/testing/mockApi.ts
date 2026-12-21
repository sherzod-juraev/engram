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

/** A status and an optional body. */
type Answer = readonly [status: number, body?: unknown];

/**
 * Answer by the path of the request. The key is the path without the query string, for example
 * '/users/me'. A value may be a function of the full address and of the request options, to answer
 * by a query parameter or by the method. A path without an answer gets 404 with a text that names
 * it, so a forgotten answer is easy to find in the failure of a test.
 */
export function respondByPath(
  fetchMock: Mock<typeof fetch>,
  answers: Record<string, Answer | ((url: URL, init?: RequestInit) => Answer)>,
): void {
  fetchMock.mockImplementation((input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const answer = answers[url.pathname];
    const [status, body] =
      answer === undefined
        ? ([404, { detail: `No answer is set for ${url.pathname}` }] as const)
        : typeof answer === 'function'
          ? answer(url, init)
          : answer;
    return Promise.resolve(jsonResponse(status, body));
  });
}
