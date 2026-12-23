import { Card as BootstrapCard } from 'react-bootstrap';

import { ActionsMenu } from '../../shared/components/ActionsMenu';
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
 * characters cannot push the page wider than the screen. The menu only reports the click; the
 * page owns the dialogs.
 */
export function CardItem({ card, onEdit, onDelete }: CardItemProps) {
  // A screen reader says which card the menu belongs to. A front can be long, so it is cut.
  const name = card.front.slice(0, 40);

  return (
    <BootstrapCard>
      <BootstrapCard.Body className="d-flex align-items-start gap-2">
        <div
          className="card-sides flex-grow-1 text-break"
          style={{ whiteSpace: 'pre-line', minWidth: 0 }}
        >
          <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
          <BootstrapCard.Text>{card.front}</BootstrapCard.Text>
          <BootstrapCard.Subtitle className="text-muted small mb-1">Back</BootstrapCard.Subtitle>
          <BootstrapCard.Text className="mb-0">{card.back}</BootstrapCard.Text>
        </div>
        <ActionsMenu name={name} onEdit={onEdit} onDelete={onDelete} />
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
