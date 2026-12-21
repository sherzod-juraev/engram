import { useQueryClient } from '@tanstack/react-query';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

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
