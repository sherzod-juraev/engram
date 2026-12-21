import { Button, Container, Navbar } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router';

import { useAuth } from '../features/auth/AuthContext';
import { useCurrentUser } from '../features/auth/useCurrentUser';

/** The bar at the top: the name of the application and, for a logged-in user, the email and the logout. */
export function AppNavbar() {
  const { token, logout } = useAuth();
  // RequireAuth asks the same question. The two components share one request.
  const { data: user } = useCurrentUser();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    void navigate('/login');
  }

  return (
    <Navbar className="border-bottom">
      <Container>
        <Navbar.Brand as={Link} to="/">
          engram
        </Navbar.Brand>
        {token !== null && (
          <div className="d-flex align-items-center gap-3">
            {user !== undefined && <span>{user.email}</span>}
            <Button variant="outline-secondary" size="sm" onClick={handleLogout}>
              Log out
            </Button>
          </div>
        )}
      </Container>
    </Navbar>
  );
}
