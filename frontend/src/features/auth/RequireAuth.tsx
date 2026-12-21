import { useEffect } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Navigate, Outlet } from 'react-router';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from './AuthContext';
import { useCurrentUser } from './useCurrentUser';

/**
 * Show the pages inside it only to a user whom the backend knows.
 *
 * - Without a token the user goes to the login page.
 * - A 401 answer means that the backend refuses the token (it expired or it is wrong), so the
 *   token is deleted and the user goes to the login page.
 * - Any other failure, such as a lost network, keeps the token. The user is still logged in.
 */
export function RequireAuth() {
  const { token, logout } = useAuth();
  const { data, error, isPending } = useCurrentUser();
  const isRefused = error instanceof ApiError && error.status === 401;

  // Changing state while the screen is drawn is not allowed, so the logout runs after the draw.
  useEffect(() => {
    if (isRefused) {
      logout();
    }
  }, [isRefused, logout]);

  if (token === null || isRefused) {
    return <Navigate to="/login" replace />;
  }
  if (isPending) {
    return (
      <Spinner animation="border" role="status">
        <span className="visually-hidden">Loading...</span>
      </Spinner>
    );
  }
  if (data === undefined) {
    return (
      <Alert variant="danger">
        We could not check your login: {error?.message ?? 'unknown error'}. Try again later.
      </Alert>
    );
  }
  return <Outlet />;
}
