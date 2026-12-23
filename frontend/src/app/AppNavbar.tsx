import { LogOut } from 'lucide-react';
import { Button, Container, Navbar } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router';

import { useAuth } from '../features/auth/AuthContext';
import { useCurrentUser } from '../features/auth/useCurrentUser';
import { ThemeMenu } from '../shared/theme/ThemeMenu';

/**
 * The bar at the top: the name of the application, the theme menu and, for a logged-in user, the
 * email and the logout. The bar stays in view while the page scrolls.
 */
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
    <Navbar className="border-bottom bg-body-tertiary" sticky="top">
      <Container className="gap-3">
        <Navbar.Brand as={Link} to="/" className="fw-bold me-0">
          engram
        </Navbar.Brand>
        <div className="d-flex align-items-center gap-2 gap-sm-3">
          {/* A narrow screen has no room for the email. */}
          {token !== null && user !== undefined && (
            <span className="d-none d-sm-inline small text-body-secondary">{user.email}</span>
          )}
          <ThemeMenu />
          {token !== null && (
            <Button
              variant="outline-secondary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={handleLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              Log out
            </Button>
          )}
        </div>
      </Container>
    </Navbar>
  );
}
