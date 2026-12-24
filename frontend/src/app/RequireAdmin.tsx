import { Outlet } from 'react-router';

import { useCurrentUser } from '../features/auth/useCurrentUser';
import { NotFoundPage } from './NotFoundPage';

/**
 * Show the pages inside it only to an admin. Another user sees the same page as at an unknown
 * address. It stands inside RequireAuth, which has already loaded the user.
 *
 * This only hides the pages. The protection of the data is in the backend, which answers 403.
 */
export function RequireAdmin() {
  const { data: user } = useCurrentUser();
  return user?.is_admin === true ? <Outlet /> : <NotFoundPage />;
}
