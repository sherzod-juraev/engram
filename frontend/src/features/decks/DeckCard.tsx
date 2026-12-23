import { Play } from 'lucide-react';
import { Badge, Card } from 'react-bootstrap';
import { Link } from 'react-router';

import { ActionsMenu } from '../../shared/components/ActionsMenu';
import type { DeckSummary } from './types';

interface DeckCardProps {
  deck: DeckSummary;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * One deck: the title (a link to the cards of the deck), the description, the number of cards and
 * the number of due cards, with a link to the review when a card is due and a menu to view, edit and
 * delete the deck. The card only reports the click. The page owns the dialogs,
 * so a dialog stays open even when a new read of the list removes the card behind it.
 */
export function DeckCard({ deck, onEdit, onDelete }: DeckCardProps) {
  return (
    <Card className="h-100">
      <Card.Body>
        <div className="d-flex justify-content-between align-items-start gap-2">
          <Card.Title as="h2" className="h5 text-break">
            <Link to={`/decks/${deck.id}`} className="text-reset title-link">
              {deck.title}
            </Link>
          </Card.Title>
          <ActionsMenu
            name={deck.title}
            viewTo={`/decks/${deck.id}`}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </div>
        {deck.description !== '' && <Card.Text>{deck.description}</Card.Text>}
        <Badge bg="secondary" className="me-2">
          {deck.card_count} {deck.card_count === 1 ? 'card' : 'cards'}
        </Badge>
        <Badge bg={deck.due_count > 0 ? 'primary' : 'secondary'}>{deck.due_count} due</Badge>
        {deck.due_count > 0 && (
          <div className="mt-3">
            <Link
              to={`/decks/${deck.id}/review`}
              className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
              aria-label={`Review ${deck.title}`}
            >
              <Play size={16} aria-hidden="true" />
              Review
            </Link>
          </div>
        )}
      </Card.Body>
    </Card>
  );
}
