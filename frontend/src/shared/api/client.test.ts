import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiRequest } from './client';
import { ApiError } from './errors';

const fetchMock = vi.fn<typeof fetch>();

function answer(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

/** Return the address and the options of the only request that the client sent. */
function sentRequest(): { url: string; init: RequestInit; headers: Headers } {
  const call = fetchMock.mock.calls[0];
  if (call === undefined) {
    throw new Error('The client did not call fetch.');
  }
  const [url, init = {}] = call;
  if (typeof url !== 'string') {
    throw new Error('The client must call fetch with a text address.');
  }
  return { url, init, headers: new Headers(init.headers) };
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'http://api.test');
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('sends a GET request and returns the JSON of the answer', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: '1', email: 'a@b.com' }));

    const user = await apiRequest<{ id: string; email: string }>('/users/me');

    expect(user).toEqual({ id: '1', email: 'a@b.com' });
    const { url, init } = sentRequest();
    expect(url).toBe('http://api.test/users/me');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('removes the trailing slash of the address of the API', async () => {
    vi.stubEnv('VITE_API_URL', 'http://api.test/');
    fetchMock.mockResolvedValue(answer(200, {}));

    await apiRequest('/users/me');

    expect(sentRequest().url).toBe('http://api.test/users/me');
  });

  it('sends a JSON body with the method POST', async () => {
    fetchMock.mockResolvedValue(answer(201, { id: '1' }));

    await apiRequest('/auth/register', { json: { email: 'a@b.com', password: 'secret123' } });

    const { init, headers } = sentRequest();
    expect(init.method).toBe('POST');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe('{"email":"a@b.com","password":"secret123"}');
  });

  it('sends a form body that is encoded as a form', async () => {
    fetchMock.mockResolvedValue(answer(200, { access_token: 't', token_type: 'bearer' }));

    await apiRequest('/auth/login', { form: { username: 'a@b.com', password: 'secret123' } });

    const { init, headers } = sentRequest();
    expect(init.method).toBe('POST');
    expect(headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(init.body).toBe('username=a%40b.com&password=secret123');
  });

  it('sends the token as a bearer header', async () => {
    fetchMock.mockResolvedValue(answer(200, {}));

    await apiRequest('/users/me', { token: 'abc' });

    expect(sentRequest().headers.get('Authorization')).toBe('Bearer abc');
  });

  it('sends no Authorization header without a token', async () => {
    fetchMock.mockResolvedValue(answer(200, {}));

    await apiRequest('/users/me');

    expect(sentRequest().headers.has('Authorization')).toBe(false);
  });

  it('returns undefined for an answer without a body', async () => {
    fetchMock.mockResolvedValue(answer(204));

    await expect(apiRequest('/decks/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('turns a 401 answer into an ApiError with the text of the detail', async () => {
    fetchMock.mockResolvedValue(answer(401, { detail: 'The email or the password is wrong' }));

    const error = await apiRequest('/auth/login', { form: {} }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 401,
      message: 'The email or the password is wrong',
      fieldErrors: [],
    });
  });

  it('turns a 409 answer into an ApiError', async () => {
    fetchMock.mockResolvedValue(answer(409, { detail: 'The email is already registered' }));

    await expect(apiRequest('/auth/register', { json: {} })).rejects.toMatchObject({
      status: 409,
      message: 'The email is already registered',
    });
  });

  it('reads the fields of a 422 answer from the last part of loc', async () => {
    fetchMock.mockResolvedValue(
      answer(422, {
        detail: [
          { type: 'string_too_short', loc: ['body', 'password'], msg: 'Too short', input: 'x' },
          { type: 'value_error', loc: ['body', 'email'], msg: 'Not an email', input: 'y' },
        ],
      }),
    );

    await expect(apiRequest('/auth/register', { json: {} })).rejects.toMatchObject({
      status: 422,
      fieldErrors: [
        { field: 'password', message: 'Too short' },
        { field: 'email', message: 'Not an email' },
      ],
    });
  });

  it('gives a general message when the body of an error is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));

    await expect(apiRequest('/users/me')).rejects.toMatchObject({
      status: 502,
      message: 'The request failed with the status 502',
    });
  });

  it('turns a network failure into an ApiError with the status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(apiRequest('/users/me')).rejects.toMatchObject({
      status: 0,
      message: 'The server cannot be reached',
    });
  });

  it('fails with a clear message when VITE_API_URL is not set', async () => {
    vi.stubEnv('VITE_API_URL', '');

    await expect(apiRequest('/users/me')).rejects.toThrow('VITE_API_URL is not set');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
