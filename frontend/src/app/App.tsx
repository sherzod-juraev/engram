import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { AuthProvider } from '../features/auth/AuthProvider';
import { createQueryClient } from '../shared/api/queryClient';
import { routes } from './routes';

// Both objects are created once, when the module is loaded. If App created them while it
// renders, every render would start with an empty cache and a new router.
const queryClient = createQueryClient();
const router = createBrowserRouter(routes);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}
