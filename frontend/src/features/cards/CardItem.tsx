import { Pencil, Trash2 } from 'lucide-react';
import { Button, Card as BootstrapCard } from 'react-bootstrap';

import type { Card } from './types';

interface CardItemProps {
  card: Card;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * One card with both of its sides. The list that manages cards shows the answer too, because
 * the user must see both sides to check or to change a card. The review page, which comes later,
 * shows the front first and the back after the user answers.
 *
 * The text keeps its line breaks (`pre-line`) and breaks a very long word, so a card of 2000
 * characters cannot push the page wider than the screen. The buttons only report the click; the
 * page owns the dialogs.
 */
export function CardItem({ card, onEdit, onDelete }: CardItemProps) {
  // A screen reader says which card a button belongs to. A front can be long, so it is cut.
  const name = card.front.slice(0, 40);

  return (
    <BootstrapCard>
      <BootstrapCard.Body className="text-break" style={{ whiteSpace: 'pre-line' }}>
        <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
        <BootstrapCard.Text>{card.front}</BootstrapCard.Text>
        <BootstrapCard.Subtitle className="text-muted small mb-1">Back</BootstrapCard.Subtitle>
        <BootstrapCard.Text>{card.back}</BootstrapCard.Text>
        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            aria-label={`Edit ${name}`}
            title="Edit"
            onClick={onEdit}
          >
            <Pencil size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="outline-danger"
            size="sm"
            aria-label={`Delete ${name}`}
            title="Delete"
            onClick={onDelete}
          >
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
