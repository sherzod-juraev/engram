import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AuthProvider } from '../features/auth/AuthProvider';
import { saveToken } from '../features/auth/tokenStorage';
import { mockApi, respondByPath } from '../shared/testing/mockApi';
import { renderWithProviders } from '../shared/testing/renderWithProviders';
import { routes } from './routes';

describe('routes', () => {
  const fetchMock = mockApi();

  /** The answers of a logged-in user who has no decks. */
  function answerAsLoggedInUser() {
    respondByPath(fetchMock, {
      '/summary/due': [200, { due_count: 0, deck_count: 0 }],
      '/users/me': [200, { id: '1', email: 'a@b.com' }],
      '/summary/decks': [
        200,
        {
          items: [],
          total: 0,
          page: 1,
          page_size: 12,
          total_pages: 0,
          next_page: null,
          previous_page: null,
        },
      ],
    });
  }

  it('shows the login page at /login', async () => {
    renderWithProviders(routes, '/login', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows the register page at /register', async () => {
    renderWithProviders(routes, '/register', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Sign up' })).toBeInTheDocument();
  });

  it('shows the about page at /about without a token', async () => {
    renderWithProviders(routes, '/about', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'About' })).toBeInTheDocument();
  });

  it('shows the decks page at /decks to a logged-in user', async () => {
    saveToken('tok');
    answerAsLoggedInUser();

    renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Decks' })).toBeInTheDocument();
  });

  it('shows the cards of a deck at /decks/:deckId to a logged-in user', async () => {
    saveToken('tok');
    respondByPath(fetchMock, {
      '/users/me': [200, { id: '1', email: 'a@b.com' }],
      '/decks/abc': [200, { id: 'abc', title: 'Biology', description: '', created_at: 'x' }],
      '/decks/abc/cards': [
        200,
        {
          items: [],
          total: 0,
          page: 1,
          page_size: 10,
          total_pages: 0,
          next_page: null,
          previous_page: null,
        },
      ],
    });

    renderWithProviders(routes, '/decks/abc', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Biology' })).toBeInTheDocument();
  });

  it('sends a user without a token from /decks/:deckId to /login', async () => {
    const { router } = renderWithProviders(routes, '/decks/abc', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('sends a user without a token from /decks to /login', async () => {
    const { router } = renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows the home page at / without a token', async () => {
    const { router } = renderWithProviders(routes, '/', AuthProvider);

    expect(
      await screen.findByRole('heading', { name: 'Remember what you learn.' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('keeps a logged-in user on the home page', async () => {
    saveToken('tok');
    answerAsLoggedInUser();

    const { router } = renderWithProviders(routes, '/', AuthProvider);

    expect(
      await screen.findByRole('heading', { name: 'Remember what you learn.' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows the reviews page at /reviews to a logged-in user', async () => {
    saveToken('tok');
    answerAsLoggedInUser();

    renderWithProviders(routes, '/reviews', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Reviews' })).toBeInTheDocument();
  });

  it('sends a user without a token from /reviews to /login', async () => {
    const { router } = renderWithProviders(routes, '/reviews', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it.each([
    ['/terms', 'Terms of Service'],
    ['/privacy', 'Privacy Policy'],
  ])('shows the page at %s to a visitor without a token', async (path, title) => {
    respondByPath(fetchMock, {});

    renderWithProviders(routes, path, AuthProvider);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });

  it('asks the backend once, although the navbar and the guard both need the user', async () => {
    saveToken('tok');
    answerAsLoggedInUser();

    renderWithProviders(routes, '/decks', AuthProvider);

    expect(await screen.findByText('a@b.com')).toBeInTheDocument();
    const userRequests = fetchMock.mock.calls.filter(
      ([url]) => typeof url === 'string' && url.endsWith('/users/me'),
    );
    expect(userRequests).toHaveLength(1);
  });

  it('shows the admin page and its link to an admin', async () => {
    saveToken('tok');
    respondByPath(fetchMock, {
      '/summary/due': [200, { due_count: 0, deck_count: 0 }],
      '/users/me': [200, { id: '1', email: 'a@b.com', is_admin: true }],
    });

    renderWithProviders(routes, '/admin', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Admin' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument();
  });

  it('hides the admin page and its link from another user', async () => {
    saveToken('tok');
    answerAsLoggedInUser();

    renderWithProviders(routes, '/admin', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => (url as string).includes('/admin'))).toBe(false);
  });

  it('shows a message at an unknown address', async () => {
    renderWithProviders(routes, '/nowhere', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
