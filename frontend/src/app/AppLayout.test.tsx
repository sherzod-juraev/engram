import { act, screen, waitFor, within } from '@testing-library/react';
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
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('offers no sign up when the registration is closed', async () => {
    respondByPath(fetchMock, { '/auth/registration': [200, { open: false }] });
    renderWithProviders(routes, '/page', AuthProvider);

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Sign up' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('warns that the application is a prototype', () => {
    renderWithProviders(routes, '/page', AuthProvider);

    expect(screen.getByRole('note')).toHaveTextContent(site.prototypeNotice);
  });

  it('links to the pages, to the login and to the source code', () => {
    renderWithProviders(routes, '/page', AuthProvider);

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Decks' })).toHaveAttribute('href', '/decks');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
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

  it('opens the side panel and closes it after a link', async () => {
    renderWithProviders(routes, '/page', AuthProvider);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Open the menu' }));
    const panel = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(panel).getByRole('button', { name: 'Theme' })).toBeInTheDocument();

    await user.click(within(panel).getByRole('link', { name: 'Decks' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Decks stub' })).toBeInTheDocument();
  });

  it('closes the side panel on Escape, on its button and on a click beside it', async () => {
    renderWithProviders(routes, '/page', AuthProvider);
    const user = userEvent.setup();
    const closes = [
      () => user.keyboard('{Escape}'),
      () => user.click(screen.getByRole('button', { name: 'Close' })),
      () => user.click(document.querySelector('.offcanvas-backdrop') as Element),
    ];

    for (const close of closes) {
      await user.click(screen.getByRole('button', { name: 'Open the menu' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      await close();
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
    }
  });

  it('closes the side panel when the window becomes wide', async () => {
    const listeners: (() => void)[] = [];
    const query = {
      matches: false,
      addEventListener: (_: string, listener: () => void) => listeners.push(listener),
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
    };
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue(query as unknown as MediaQueryList);
    renderWithProviders(routes, '/page', AuthProvider);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Open the menu' }));

    query.matches = true;
    act(() => {
      listeners.forEach((listener) => {
        listener();
      });
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    spy.mockRestore();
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
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    // The theme is on the settings page now, so the menu of the header is for visitors only.
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    expect(screen.queryByRole('button', { name: 'Theme' })).not.toBeInTheDocument();
  });

  it('calls a user with a name by the name', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com', first_name: 'Ada', last_name: null });

    renderWithProviders(routes, '/page', AuthProvider);

    expect(await screen.findByText('Ada')).toBeInTheDocument();
    expect(screen.queryByText('a@b.com')).not.toBeInTheDocument();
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
    // The closed panel hides the number, so the menu button says that cards are due.
    expect(
      screen.getByRole('button', { name: 'Open the menu, cards are due' }),
    ).toBeInTheDocument();
  });

  it('logs out, deletes the token and opens the login page', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });
    const { router } = renderWithProviders(routes, '/page', AuthProvider);
    await screen.findByText('a@b.com');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Login stub' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(readToken()).toBeNull();
    expect(screen.queryByText('a@b.com')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });
});
