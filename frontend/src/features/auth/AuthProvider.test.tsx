import { QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { apiRequest } from '../../shared/api/client';
import { ApiError } from '../../shared/api/errors';
import { createQueryClient } from '../../shared/api/queryClient';
import { mockApi, respondWith } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { useAuth } from './AuthContext';
import { AuthProvider } from './AuthProvider';
import { readToken, saveToken } from './tokenStorage';

/** A small component that shows the token and has a button for each action. */
function Probe() {
  const { token, login, logout } = useAuth();
  const queryClient = useQueryClient();
  const [cache, setCache] = useState('not checked');

  return (
    <>
      <p>token: {token ?? 'none'}</p>
      <p>cache: {cache}</p>
      <button
        onClick={() => {
          login('new-token');
        }}
      >
        log in
      </button>
      <button
        onClick={() => {
          queryClient.setQueryData(['loaded'], 'data of the user');
        }}
      >
        load
      </button>
      <button
        onClick={() => {
          setCache(queryClient.getQueryData(['loaded']) === undefined ? 'empty' : 'filled');
        }}
      >
        check cache
      </button>
      <button onClick={logout}>log out</button>
    </>
  );
}

const routes = [{ path: '/', element: <Probe /> }];

describe('AuthProvider', () => {
  it('starts without a token when the storage is empty', () => {
    renderWithProviders(routes, '/', AuthProvider);

    expect(screen.getByText('token: none')).toBeInTheDocument();
  });

  it('starts with the token that the storage holds', () => {
    saveToken('saved-token');

    renderWithProviders(routes, '/', AuthProvider);

    expect(screen.getByText('token: saved-token')).toBeInTheDocument();
  });

  it('keeps a new token in state and in the storage', async () => {
    renderWithProviders(routes, '/', AuthProvider);

    await userEvent.setup().click(screen.getByRole('button', { name: 'log in' }));

    expect(screen.getByText('token: new-token')).toBeInTheDocument();
    expect(readToken()).toBe('new-token');
  });

  it('forgets the token and clears the cache on logout', async () => {
    saveToken('saved-token');
    renderWithProviders(routes, '/', AuthProvider);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'load' }));
    await user.click(screen.getByRole('button', { name: 'check cache' }));
    expect(screen.getByText('cache: filled')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'log out' }));
    await user.click(screen.getByRole('button', { name: 'check cache' }));

    expect(screen.getByText('token: none')).toBeInTheDocument();
    expect(readToken()).toBeNull();
    expect(screen.getByText('cache: empty')).toBeInTheDocument();
  });
});

/** A component that sends one query and one mutation, to see which of them logs the user out. */
function Requests() {
  const { token } = useAuth();
  const query = useQuery({
    queryKey: ['probe'],
    queryFn: () => apiRequest<string>('/probe', { token: token ?? undefined }),
    enabled: token !== null,
  });
  const mutation = useMutation({
    mutationFn: () => apiRequest<string>('/probe', { method: 'POST', json: {} }),
  });

  return (
    <>
      <p>token: {token ?? 'none'}</p>
      <p>query: {query.isError ? 'failed' : 'not failed'}</p>
      <p>mutation: {mutation.isError ? 'failed' : 'not failed'}</p>
      <button
        onClick={() => {
          mutation.mutate();
        }}
      >
        send
      </button>
    </>
  );
}

describe('AuthProvider and the answer 401', () => {
  const fetchMock = mockApi();
  const requestRoutes = [{ path: '/', element: <Requests /> }];

  it('logs the user out when a query is refused with 401', async () => {
    saveToken('tok');
    respondWith(fetchMock, 401, { detail: 'The token is invalid or has expired' });

    renderWithProviders(requestRoutes, '/', AuthProvider);

    expect(await screen.findByText('token: none')).toBeInTheDocument();
    expect(readToken()).toBeNull();
  });

  it.each([403, 404, 500])(
    'keeps the user logged in when a query fails with %i',
    async (status) => {
      saveToken('tok');
      respondWith(fetchMock, status, { detail: 'Something failed' });

      renderWithProviders(requestRoutes, '/', AuthProvider);

      expect(await screen.findByText('query: failed')).toBeInTheDocument();
      expect(screen.getByText('token: tok')).toBeInTheDocument();
      expect(readToken()).toBe('tok');
    },
  );

  it('keeps the user logged in when the server cannot be reached', async () => {
    saveToken('tok');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    renderWithProviders(requestRoutes, '/', AuthProvider);

    expect(await screen.findByText('query: failed')).toBeInTheDocument();
    expect(readToken()).toBe('tok');
  });

  it('does not log the user out when a mutation gets 401, as a wrong password does', async () => {
    saveToken('tok');
    // The query succeeds, so only the mutation fails.
    fetchMock.mockImplementation((_input, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? new Response(JSON.stringify({ detail: 'Wrong email or password' }), { status: 401 })
          : new Response(JSON.stringify('ok'), { status: 200 }),
      ),
    );
    renderWithProviders(requestRoutes, '/', AuthProvider);
    await screen.findByText('query: not failed');

    await userEvent.setup().click(screen.getByRole('button', { name: 'send' }));

    expect(await screen.findByText('mutation: failed')).toBeInTheDocument();
    expect(screen.getByText('token: tok')).toBeInTheDocument();
    expect(readToken()).toBe('tok');
  });

  it('stops listening to the queries when the provider goes away', async () => {
    saveToken('tok');
    const queryClient = createQueryClient();
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <p>app</p>
        </AuthProvider>
      </QueryClientProvider>,
    );
    unmount();

    await queryClient
      .fetchQuery({
        queryKey: ['late'],
        queryFn: () => Promise.reject(new ApiError(401, 'Refused')),
        retry: false,
      })
      .catch(() => undefined);

    expect(readToken()).toBe('tok');
  });
});
