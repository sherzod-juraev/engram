import { TriangleAlert } from 'lucide-react';
import { Container } from 'react-bootstrap';

import site from '../shared/content/site.json';

/**
 * The warning below the header of every page that the application is a prototype. It scrolls with
 * the page and has no close button, so every visitor can read it.
 */
export function PrototypeNotice() {
  return (
    <div role="note" className="bg-warning-subtle text-warning-emphasis border-bottom py-2 small">
      <Container className="d-flex align-items-start gap-2">
        <TriangleAlert size={16} aria-hidden="true" className="flex-shrink-0 mt-1" />
        <span>{site.prototypeNotice}</span>
      </Container>
    </div>
  );
}
