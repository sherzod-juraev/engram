import { Container } from 'react-bootstrap';
import { Outlet } from 'react-router';

import { AppNavbar } from './AppNavbar';

/** The frame of every page: the page of the current address is drawn in place of the Outlet. */
export function AppLayout() {
  return (
    <>
      <AppNavbar />
      <Container as="main" className="py-4">
        <Outlet />
      </Container>
    </>
  );
}
