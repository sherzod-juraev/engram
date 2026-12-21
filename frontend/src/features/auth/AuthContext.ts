import { createContext, useContext } from 'react';

export interface AuthState {
  /** The access token, or null when nobody is logged in. */
  token: string | null;
  /** Keep a new token: in the storage, so a reload keeps it, and in state, so the screen updates. */
  login: (token: string) => void;
  /** Forget the token and everything that was loaded with it. */
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** Read the state of the login. It works only inside an AuthProvider. */
export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (state === null) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return state;
}
