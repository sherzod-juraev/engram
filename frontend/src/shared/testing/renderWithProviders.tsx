import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { Fragment, type ComponentType, type ReactNode } from 'react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { createQueryClient } from '../api/queryClient';

/**
 * Render routes inside the providers that the application uses.
 *
 * The router keeps its address in memory, so a test chooses the address with `path` and the
 * browser is not involved. Each call creates a new query client, so the cache of one test never
 * reaches another test. The result has the router too, so a test can read the final address.
 *
 * A test may pass one more provider, for example AuthProvider. A shared helper cannot import it,
 * because shared code never imports a feature. The provider sits inside the query provider.
 */
export function renderWithProviders(
  routes: RouteObject[],
  path = '/',
  Provider: ComponentType<{ children: ReactNode }> = Fragment,
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = createQueryClient();
  // The real rule repeats a failed query, and the waits between the repeats would make a test
  // slow. A wait of zero keeps the rule and removes the delay.
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <Provider>
        <RouterProvider router={router} />
      </Provider>
    </QueryClientProvider>,
  );
  return { ...result, router };
}
