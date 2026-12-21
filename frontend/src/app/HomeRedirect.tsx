import { Navigate } from 'react-router';

import { useAuth } from '../features/auth/AuthContext';

/** The address / has no page of its own: it leads to the decks, or to the login page without a token. */
export function HomeRedirect() {
  const { token } = useAuth();

  return <Navigate to={token === null ? '/login' : '/decks'} replace />;
}
