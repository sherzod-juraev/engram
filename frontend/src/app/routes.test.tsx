import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AuthProvider } from '../features/auth/AuthProvider';
import { saveToken } from '../features/auth/tokenStorage';
import { mockApi, respondWith } from '../shared/testing/mockApi';
import { renderWithProviders } from '../shared/testing/renderWithProviders';
import { routes } from './routes';

describe('routes', () => {
  const fetchMock = mockApi();

  it('shows the login page at /login', async () => {
    renderWithProviders(routes, '/login', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('shows the register page at /register', async () => {
    renderWithProviders(routes, '/register', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument();
  });

  it('shows the decks page at /decks to a logged-in user', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });

    renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Decks' })).toBeInTheDocument();
  });

  it('sends a user without a token from /decks to /login', async () => {
    const { router } = renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('redirects / to /login without a token', async () => {
    const { router } = renderWithProviders(routes, '/', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('redirects / to /decks with a token', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });

    const { router } = renderWithProviders(routes, '/', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Decks' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks');
  });

  it('asks the backend once, although the navbar and the guard both need the user', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });

    renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByText('a@b.com')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a message at an unknown address', async () => {
    renderWithProviders(routes, '/nowhere', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
