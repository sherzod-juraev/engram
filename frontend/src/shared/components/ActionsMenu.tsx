import { EllipsisVertical, Eye, History, Pencil, Trash2, type LucideIcon } from 'lucide-react';
import { useRef } from 'react';
import { Dropdown } from 'react-bootstrap';
import { Link } from 'react-router';

interface ActionsMenuProps {
  /** What the actions belong to. A screen reader reads it on the button that opens the menu. */
  name: string;
  /** The page that shows the item. Without it the menu has no View. */
  viewTo?: string;
  /** The page with the history of the item. Without it the menu has no History. */
  historyTo?: string;
  /** Without it the menu has no Edit. */
  onEdit?: () => void;
  /** One more action of this kind of item. It stands before Delete. */
  extraAction?: { label: string; icon: LucideIcon; onSelect: () => void };
  onDelete: () => void;
}

/** A button with three dots that opens the actions of one item of a list. */
export function ActionsMenu({
  name,
  viewTo,
  historyTo,
  onEdit,
  extraAction,
  onDelete,
}: ActionsMenuProps) {
  const toggle = useRef<HTMLButtonElement>(null);

  // Edit and Delete open a dialog, and a closing dialog gives the focus back to where it was.
  // The item of the menu is hidden by then, so the focus moves to the button of the menu first.
  function choose(action: () => void) {
    toggle.current?.focus();
    action();
  }

  return (
    <Dropdown align="end" className="flex-shrink-0">
      <Dropdown.Toggle
        ref={toggle}
        variant="link"
        size="sm"
        className="actions-toggle"
        aria-label={`Actions for ${name}`}
        title="Actions"
      >
        <EllipsisVertical size={18} aria-hidden="true" />
      </Dropdown.Toggle>
      {/* "fixed" lets the menu leave a box that scrolls, such as a wide table, which would cut it. */}
      <Dropdown.Menu className="actions-menu" popperConfig={{ strategy: 'fixed' }}>
        {viewTo !== undefined && (
          <Dropdown.Item as={Link} to={viewTo} className="d-flex align-items-center gap-2">
            <Eye size={16} aria-hidden="true" />
            View
          </Dropdown.Item>
        )}
        {historyTo !== undefined && (
          <Dropdown.Item as={Link} to={historyTo} className="d-flex align-items-center gap-2">
            <History size={16} aria-hidden="true" />
            History
          </Dropdown.Item>
        )}
        {onEdit !== undefined && (
          <Dropdown.Item
            as="button"
            type="button"
            className="d-flex align-items-center gap-2"
            onClick={() => {
              choose(onEdit);
            }}
          >
            <Pencil size={16} aria-hidden="true" />
            Edit
          </Dropdown.Item>
        )}
        {extraAction !== undefined && (
          <Dropdown.Item
            as="button"
            type="button"
            className="d-flex align-items-center gap-2"
            onClick={() => {
              choose(extraAction.onSelect);
            }}
          >
            <extraAction.icon size={16} aria-hidden="true" />
            {extraAction.label}
          </Dropdown.Item>
        )}
        <Dropdown.Item
          as="button"
          type="button"
          className="d-flex align-items-center gap-2 text-danger"
          onClick={() => {
            choose(onDelete);
          }}
        >
          <Trash2 size={16} aria-hidden="true" />
          Delete
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  );
}
