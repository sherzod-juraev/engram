import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './errors';

const MAX_RETRIES = 2;

/**
 * Decide whether TanStack Query repeats a failed query.
 *
 * An answer with a status from 400 to 499 means that the request itself is wrong or not allowed,
 * so the same request fails again and is not repeated. A network failure (status 0), a server
 * error and any other error are repeated up to MAX_RETRIES times.
 */
export function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

/** Create a client with the rules of engram. The application creates one, each test its own. */
export function createQueryClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } });
}
