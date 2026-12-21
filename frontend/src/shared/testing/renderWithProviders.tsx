import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { createQueryClient } from '../api/queryClient';

/**
 * Render routes inside the providers that the application uses.
 *
 * The router keeps its address in memory, so a test chooses the address with `path` and the
 * browser is not involved. Each call creates a new query client, so the cache of one test never
 * reaches another test. The result has the router too, so a test can read the final address.
 */
export function renderWithProviders(routes: RouteObject[], path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router };
}
