import {
  House,
  Info,
  Layers,
  LogOut,
  Repeat,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Container, Nav, Navbar, Offcanvas } from 'react-bootstrap';
import { Link, NavLink, useNavigate } from 'react-router';

import { useAuth } from '../features/auth/AuthContext';
import { displayName } from '../features/auth/displayName';
import { useCurrentUser } from '../features/auth/useCurrentUser';
import { useRegistrationOpen } from '../features/auth/useRegistrationOpen';
import { useDueTotals } from '../features/reviews/useDueTotals';
import { ThemeMenu } from '../shared/theme/ThemeMenu';

const PAGES = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/decks', label: 'Decks', Icon: Layers },
  { to: '/reviews', label: 'Reviews', Icon: Repeat },
  { to: '/about', label: 'About', Icon: Info },
];

const ADMIN_PAGE = { to: '/admin', label: 'Admin', Icon: ShieldCheck };

/** The width from which the header has room for the links: the breakpoint "sm" of Bootstrap. */
const WIDE_QUERY = '(min-width: 576px)';

/**
 * The bar at the top: the name of the application, the links to the pages, the theme menu and
 * the links to sign in and, while the registration is open, to sign up or, for a logged-in user, the name, the links to the profile and the settings and the sign out button. The bar stays in view while the
 * page scrolls. On a narrow screen the links and the account controls are in a side panel
 * that a button opens. A wide screen shows the content of the same panel inside the bar.
 */
export function AppNavbar() {
  const { token, logout } = useAuth();
  // RequireAuth asks the same question. The two components share one request.
  const { data: user } = useCurrentUser();
  const { data: due } = useDueTotals();
  const registrationOpen = useRegistrationOpen(token === null);
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const hasDueCards = token !== null && due !== undefined && due.due_count > 0;
  const pages = token !== null && user?.is_admin === true ? [...PAGES, ADMIN_PAGE] : PAGES;

  // An open panel would keep its dark backdrop over a window that becomes wide, so close it.
  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    function closeWhenWide() {
      if (query.matches) setExpanded(false);
    }
    query.addEventListener('change', closeWhenWide);
    return () => {
      query.removeEventListener('change', closeWhenWide);
    };
  }, []);

  function handleLogout() {
    setExpanded(false);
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
        <Navbar.Brand as={Link} to="/" className="fw-bold me-2 me-sm-3">
          engram
        </Navbar.Brand>
        {/* These stay in the bar on every screen; a wide screen puts them after the links. */}
        <div className="d-flex align-items-center gap-1 gap-sm-2 ms-auto ms-sm-2 order-sm-last">
          {token === null && (
            <>
              <Link to="/login" className="nav-link px-1 px-sm-2">
                Sign in
              </Link>
              {/* A new visitor needs this one, so it is the filled button. */}
              {registrationOpen && (
                <Link to="/register" className="btn btn-primary btn-sm">
                  Sign up
                </Link>
              )}
            </>
          )}
          <Navbar.Toggle
            aria-controls="app-menu"
            aria-expanded={expanded}
            label={hasDueCards ? 'Open the menu, cards are due' : 'Open the menu'}
            className="position-relative"
          >
            <span className="navbar-toggler-icon" />
            {hasDueCards && (
              <span
                className="position-absolute top-0 start-100 translate-middle p-1 bg-primary rounded-circle"
                aria-hidden="true"
              />
            )}
          </Navbar.Toggle>
        </div>
        <Navbar.Offcanvas
          id="app-menu"
          className="app-menu"
          placement="end"
          aria-labelledby="app-menu-title"
        >
          <Offcanvas.Header closeButton>
            <Offcanvas.Title id="app-menu-title">Menu</Offcanvas.Title>
          </Offcanvas.Header>
          <Offcanvas.Body className="d-flex flex-column flex-sm-row flex-sm-grow-1 align-items-sm-center">
            <Nav>
              {pages.map((page) => (
                // NavLink marks the link of the current page.
                <Nav.Link
                  key={page.to}
                  as={NavLink}
                  to={page.to}
                  className="d-flex align-items-center gap-2"
                  onClick={() => {
                    setExpanded(false);
                  }}
                >
                  <page.Icon size={18} className="d-sm-none" aria-hidden="true" />
                  {page.label}{' '}
                  {page.to === '/reviews' && hasDueCards && (
                    <Badge pill>
                      {due.due_count} <span className="visually-hidden">due cards</span>
                    </Badge>
                  )}
                </Nav.Link>
              ))}
            </Nav>
            {/* The account: at the bottom of the panel, or at the right end of a wide bar. */}
            <div className="d-flex flex-column flex-sm-row align-items-end align-items-sm-center gap-2 mt-auto mt-sm-0 ms-sm-auto ps-sm-2">
              {/* The panel has room for the name; the bar only on a much wider screen. */}
              {token !== null && user !== undefined && (
                <span className="d-sm-none d-lg-inline small text-body-secondary text-break">
                  {displayName(user)}
                </span>
              )}
              {/* In the panel the buttons share the width; in the bar they are equal squares. */}
              <div className="d-flex align-items-stretch gap-2 account-actions">
                {/* A logged-in user chooses the theme on the settings page. */}
                {token === null && <ThemeMenu />}
                {token !== null && (
                  <Link
                    to="/profile"
                    className="btn btn-outline-secondary btn-sm account-button"
                    aria-label="Profile"
                    title="Profile"
                    onClick={() => {
                      setExpanded(false);
                    }}
                  >
                    <UserRound size={16} aria-hidden="true" />
                    <span className="d-sm-none">Profile</span>
                  </Link>
                )}
                {token !== null && (
                  <Link
                    to="/settings"
                    className="btn btn-outline-secondary btn-sm account-button"
                    aria-label="Settings"
                    title="Settings"
                    onClick={() => {
                      setExpanded(false);
                    }}
                  >
                    <Settings size={16} aria-hidden="true" />
                    <span className="d-sm-none">Settings</span>
                  </Link>
                )}
                {token !== null && (
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    className="account-button"
                    aria-label="Sign out"
                    title="Sign out"
                    onClick={handleLogout}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span className="d-sm-none">Sign out</span>
                  </Button>
                )}
              </div>
            </div>
          </Offcanvas.Body>
        </Navbar.Offcanvas>
      </Container>
    </Navbar>
  );
}
