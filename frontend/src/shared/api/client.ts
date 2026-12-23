import { getApiUrl } from './config';
import { ApiError, apiErrorFromBody } from './errors';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** A request may have a JSON body or a form body, never both. */
type Body = { json?: unknown; form?: never } | { json?: never; form?: Record<string, string> };

export type RequestOptions = Body & {
  /** The default is GET without a body and POST with a body. */
  method?: Method;
  /** The access token. It is sent as the header Authorization: Bearer. */
  token?: string;
};

/** Read the body of an answer as JSON. An empty or invalid body gives undefined. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Send one request to the API and return the parsed JSON of the answer.
 *
 * The caller names the type of the answer, for example apiRequest<UserRead>('/users/me').
 * TypeScript trusts this name: it does not check the answer at run time.
 *
 * Every failure is an ApiError: a bad status, or the status 0 when the server is not reachable.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers();
  let body: string | undefined;

  if (options.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.json);
  } else if (options.form !== undefined) {
    headers.set('Content-Type', 'application/x-www-form-urlencoded');
    body = new URLSearchParams(options.form).toString();
  }
  if (options.token !== undefined) {
    headers.set('Authorization', `Bearer ${options.token}`);
  }

  const method = options.method ?? (body === undefined ? 'GET' : 'POST');

  // The address is read before the try block, so a missing setting is not reported as a network
  // failure.
  const url = `${getApiUrl()}${path}`;

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body });
  } catch {
    throw new ApiError(0, 'The server cannot be reached');
  }

  const data = await readJson(response);
  if (!response.ok) {
    throw apiErrorFromBody(response.status, data);
  }
  return data as T;
}
