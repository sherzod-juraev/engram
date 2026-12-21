import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../shared/testing/renderWithProviders';
import { routes } from './routes';

describe('routes', () => {
  it('shows the login page at /login', async () => {
    renderWithProviders(routes, '/login');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('shows the register page at /register', async () => {
    renderWithProviders(routes, '/register');

    expect(await screen.findByRole('heading', { name: 'Register' })).toBeInTheDocument();
  });

  it('shows the decks page at /decks', async () => {
    renderWithProviders(routes, '/decks');

    expect(await screen.findByRole('heading', { name: 'Decks' })).toBeInTheDocument();
  });

  it('redirects / to /login', async () => {
    const { router } = renderWithProviders(routes, '/');

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows a message at an unknown address', async () => {
    renderWithProviders(routes, '/nowhere');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
