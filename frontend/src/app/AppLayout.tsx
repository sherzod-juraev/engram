import { Container } from 'react-bootstrap';
import { Outlet, ScrollRestoration } from 'react-router';

import { SettingsSync } from '../features/settings/SettingsSync';
import { AppFooter } from './AppFooter';
import { AppNavbar } from './AppNavbar';
import { PrototypeNotice } from './PrototypeNotice';

/** The frame of every page: the page of the current address is drawn in place of the Outlet. */
export function AppLayout() {
  return (
    // The column is at least as high as the window, so the footer of a short page is at the bottom.
    <div className="d-flex flex-column min-vh-100">
      <SettingsSync />
      <AppNavbar />
      <PrototypeNotice />
      <Container as="main" className="py-4 flex-grow-1">
        <Outlet />
      </Container>
      <AppFooter />
      {/* A new page starts at the top; Back returns to the old position. */}
      <ScrollRestoration />
    </div>
  );
}
