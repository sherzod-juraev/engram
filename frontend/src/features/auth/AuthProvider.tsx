import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState, type ReactNode } from 'react';

import { AuthContext } from './AuthContext';
import { deleteToken, readToken, saveToken } from './tokenStorage';

/**
 * Keep the token for the whole application.
 *
 * The token lives in state, because React redraws the screen only when state changes. The
 * storage keeps a copy, so that the token survives a reload of the page.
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

  const value = useMemo(() => ({ token, login, logout }), [token, login, logout]);

  return <AuthContext value={value}>{children}</AuthContext>;
}
