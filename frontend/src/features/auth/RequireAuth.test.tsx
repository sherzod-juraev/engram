import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockApi, respondWith } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from './AuthProvider';
import { RequireAuth } from './RequireAuth';
import { readToken, saveToken } from './tokenStorage';

const routes = [
  { path: '/login', element: <h1>Login stub</h1> },
  { element: <RequireAuth />, children: [{ path: '/secret', element: <h1>Secret page</h1> }] },
];

describe('RequireAuth', () => {
  const fetchMock = mockApi();

  it('sends a user without a token to the login page and asks nothing', async () => {
    renderWithProviders(routes, '/secret', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Login stub' })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a spinner while the backend is asked', () => {
    saveToken('tok');
    fetchMock.mockReturnValue(new Promise(() => undefined));

    renderWithProviders(routes, '/secret', AuthProvider);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Secret page' })).not.toBeInTheDocument();
  });

  it('shows the page when the backend knows the user, and sends the token', async () => {
    saveToken('tok');
    respondWith(fetchMock, 200, { id: '1', email: 'a@b.com' });

    renderWithProviders(routes, '/secret', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Secret page' })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/users/me');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('deletes the token and opens the login page when the backend answers 401', async () => {
    saveToken('expired');
    respondWith(fetchMock, 401, { detail: 'The token is invalid or has expired' });

    renderWithProviders(routes, '/secret', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'Login stub' })).toBeInTheDocument();
    expect(readToken()).toBeNull();
  });

  it('keeps the token and shows a message when the server cannot be reached', async () => {
    saveToken('tok');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    renderWithProviders(routes, '/secret', AuthProvider);

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(readToken()).toBe('tok');
    expect(screen.queryByRole('heading', { name: 'Login stub' })).not.toBeInTheDocument();
  });

  it('keeps the token when the server fails with a 500 answer', async () => {
    saveToken('tok');
    respondWith(fetchMock, 500);

    renderWithProviders(routes, '/secret', AuthProvider);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(readToken()).toBe('tok');
  });
});
