import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ApiError } from '../../shared/api/errors';

import { AuthContext } from './AuthContext';
import { deleteToken, readToken, saveToken } from './tokenStorage';

/**
 * Keep the token for the whole application.
 *
 * The token lives in state, because React redraws the screen only when state changes. The
 * storage keeps a copy, so that the token survives a reload of the page.
 *
 * The provider also applies one rule to every query: when the backend answers 401, it refuses
 * the token (it expired or it is wrong), so the user is logged out. A mutation is not watched,
 * because a 401 answer to the login form only means a wrong password.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // Passing the function and not its result makes React read the storage only once, at the start.
  const [token, setToken] = useState<string | null>(readToken);

  const login = useCallback((newToken: string) => {
    saveToken(newToken);
    setToken(newToken);
  }, []);

  const logout = useCallback(() => {
    deleteToken();
    setToken(null);
    // The next user must never see what was loaded for this user.
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    return queryClient.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'error' &&
        event.action.error instanceof ApiError &&
        event.action.error.status === 401
      ) {
        logout();
      }
    });
  }, [queryClient, logout]);

  const value = useMemo(() => ({ token, login, logout }), [token, login, logout]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
