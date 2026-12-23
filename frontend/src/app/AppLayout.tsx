import { Container } from 'react-bootstrap';
import { Outlet, ScrollRestoration } from 'react-router';

import { AppNavbar } from './AppNavbar';

/** The frame of every page: the page of the current address is drawn in place of the Outlet. */
export function AppLayout() {
  return (
    <>
      <AppNavbar />
      <Container as="main" className="py-4">
        <Outlet />
      </Container>
      {/* A new page starts at the top; Back returns to the old position. */}
      <ScrollRestoration />
    </>
  );
}
