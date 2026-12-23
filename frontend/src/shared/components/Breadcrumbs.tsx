import { Breadcrumb } from 'react-bootstrap';
import { Link } from 'react-router';

/** One step of the way. The last step is the current page and has no address. */
export interface Crumb {
  label: string;
  to?: string;
}

/** The way from the top to the current page, with a link to every page above it. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <Breadcrumb className="text-break">
      {items.map(({ label, to }) =>
        to === undefined ? (
          <Breadcrumb.Item key={label} active>
            {label}
          </Breadcrumb.Item>
        ) : (
          <Breadcrumb.Item key={to} linkAs={Link} linkProps={{ to }}>
            {label}
          </Breadcrumb.Item>
        ),
      )}
    </Breadcrumb>
  );
}
