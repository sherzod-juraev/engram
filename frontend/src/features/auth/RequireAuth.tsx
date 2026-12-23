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
 *   user goes to the login page. The AuthProvider deletes the token, for this query and for
 *   every other query.
 * - Any other failure, such as a lost network, keeps the token. The user is still logged in.
 */
export function RequireAuth() {
  const { token } = useAuth();
  const { data, error, isPending } = useCurrentUser();
  const isRefused = error instanceof ApiError && error.status === 401;

  // The redirect does not wait for the logout, so the message below is never shown for a
  // refused token.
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
        We could not check your sign-in: {error?.message ?? 'unknown error'}. Try again later.
      </Alert>
    );
  }
  return <Outlet />;
}
