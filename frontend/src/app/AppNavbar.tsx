import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Container, Nav, Navbar } from 'react-bootstrap';
import { Link, NavLink, useNavigate } from 'react-router';

import { useAuth } from '../features/auth/AuthContext';
import { useCurrentUser } from '../features/auth/useCurrentUser';
import { useDueTotals } from '../features/reviews/useDueTotals';
import { ThemeMenu } from '../shared/theme/ThemeMenu';

const PAGES = [
  { to: '/', label: 'Home' },
  { to: '/decks', label: 'Decks' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/about', label: 'About' },
];

/**
 * The bar at the top: the name of the application, the links to the pages, the theme menu and
 * the login or, for a logged-in user, the email and the logout. The bar stays in view while the
 * page scrolls. On a narrow screen the links are in a menu that a button opens.
 */
export function AppNavbar() {
  const { token, logout } = useAuth();
  // RequireAuth asks the same question. The two components share one request.
  const { data: user } = useCurrentUser();
  const { data: due } = useDueTotals();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  function handleLogout() {
    logout();
    void navigate('/login');
  }

  return (
    <Navbar
      className="app-header border-bottom"
      sticky="top"
      expand="sm"
      expanded={expanded}
      onToggle={setExpanded}
    >
      <Container>
        <Navbar.Brand as={Link} to="/" className="fw-bold">
          engram
        </Navbar.Brand>
        {/* These stay in the bar on every screen; a wide screen puts them after the links. */}
        <div className="d-flex align-items-center gap-2 ms-auto order-sm-last">
          {/* A narrow screen has no room for the email. */}
          {token !== null && user !== undefined && (
            <span className="d-none d-md-inline small text-body-secondary">{user.email}</span>
          )}
          <ThemeMenu />
          {token !== null ? (
            <Button
              variant="outline-secondary"
              size="sm"
              className="d-inline-flex align-items-center gap-1"
              onClick={handleLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              Log out
            </Button>
          ) : (
            <Link to="/login" className="btn btn-outline-primary btn-sm">
              Log in
            </Link>
          )}
          <Navbar.Toggle aria-controls="app-pages" aria-expanded={expanded} />
        </div>
        <Navbar.Collapse id="app-pages">
          <Nav>
            {PAGES.map((page) => (
              // NavLink marks the link of the current page.
              <Nav.Link
                key={page.to}
                as={NavLink}
                to={page.to}
                onClick={() => {
                  setExpanded(false);
                }}
              >
                {page.label}{' '}
                {page.to === '/reviews' &&
                  token !== null &&
                  due !== undefined &&
                  due.due_count > 0 && (
                    <Badge pill>
                      {due.due_count} <span className="visually-hidden">due cards</span>
                    </Badge>
                  )}
              </Nav.Link>
            ))}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
