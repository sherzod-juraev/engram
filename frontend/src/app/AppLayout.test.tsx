import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../features/auth/AuthProvider';
import { readToken, saveToken } from '../features/auth/tokenStorage';
import { mockApi, respondWith } from '../shared/testing/mockApi';
import { renderWithProviders } from '../shared/testing/renderWithProviders';
import { AppLayout } from './AppLayout';

const routes = [
  {
    element: <AppLayout />,
    children: [
      { path: '/page', element: <h1>A page</h1> },
      { path: '/login', element: <h1>Login stub</h1> },
    ],
  },
];

describe('AppLayout', () => {
  const fetchMock = mockApi();

  it('shows the name of the application and the page, and no logout without a token', () => {
    renderWithProviders(routes, '/page', AuthProvider);

    expect(screen.getByText('engram')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'A page' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts a new page at the top', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo');
    const { router } = renderWithProviders(routes, '/page', AuthProvider);
    scrollTo.mockClear();

    await router.navigate('/page?page=2');

    await vi.waitFor(() => {
      expect(scrollTo).toHaveBeenCalledWith(0, 0);
    });
    scrollTo.mockRestore();
  });

  it('shows the email and the logout button of a logged-in user', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });

    renderWithProviders(routes, '/page', AuthProvider);

    expect(await screen.findByText('a@b.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('logs out, deletes the token and opens the login page', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });
    const { router } = renderWithProviders(routes, '/page', AuthProvider);
    await screen.findByText('a@b.com');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Login stub' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(readToken()).toBeNull();
    expect(screen.queryByText('a@b.com')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });
});
