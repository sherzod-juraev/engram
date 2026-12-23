import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../features/auth/AuthProvider';
import { readToken, saveToken } from '../features/auth/tokenStorage';
import site from '../shared/content/site.json';
import { mockApi, respondByPath, respondWith } from '../shared/testing/mockApi';
import { renderWithProviders } from '../shared/testing/renderWithProviders';
import { AppLayout } from './AppLayout';

const routes = [
  {
    element: <AppLayout />,
    children: [
      { path: '/page', element: <h1>A page</h1> },
      { path: '/decks', element: <h1>Decks stub</h1> },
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

  it('warns that the application is a prototype', () => {
    renderWithProviders(routes, '/page', AuthProvider);

    expect(screen.getByRole('note')).toHaveTextContent(site.prototypeNotice);
  });

  it('links to the pages, to the login and to the source code', () => {
    renderWithProviders(routes, '/page', AuthProvider);

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Decks' })).toHaveAttribute('href', '/decks');
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(footer.getByRole('link', { name: 'Source code' })).toHaveAttribute(
      'href',
      site.project.repository,
    );
    expect(footer.getByRole('link', { name: 'GitHub profile' })).toHaveAttribute(
      'href',
      site.author.github,
    );
    expect(footer.getByRole('link', { name: site.project.license.name })).toHaveAttribute(
      'href',
      site.project.license.url,
    );
  });

  it('opens the menu of a narrow screen and closes it after a link', async () => {
    renderWithProviders(routes, '/page', AuthProvider);
    const user = userEvent.setup();
    const toggle = screen.getByRole('button', { name: 'Toggle navigation' });

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('link', { name: 'Decks' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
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

  it('shows the number of due cards beside the Reviews link', async () => {
    saveToken('tok');
    respondByPath(fetchMock, {
      '/users/me': [200, { id: '1', email: 'a@b.com' }],
      '/summary/due': [200, { due_count: 7, deck_count: 2 }],
    });

    renderWithProviders(routes, '/page', AuthProvider);

    expect(await screen.findByRole('link', { name: 'Reviews 7 due cards' })).toHaveAttribute(
      'href',
      '/reviews',
    );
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
