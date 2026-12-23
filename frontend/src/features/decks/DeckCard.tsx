import { Pencil, Play, Trash2 } from 'lucide-react';
import { Badge, Button, Card } from 'react-bootstrap';
import { Link } from 'react-router';

import styles from './DeckCard.module.css';
import type { DeckSummary } from './types';

interface DeckCardProps {
  deck: DeckSummary;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * One deck: the title (a link to the cards of the deck), the description, the number of cards and
 * the number of due cards, with a link to the review when a card is due and buttons to edit and to delete it. The card only reports the click. The page owns the dialogs,
 * so a dialog stays open even when a new read of the list removes the card behind it.
 */
export function DeckCard({ deck, onEdit, onDelete }: DeckCardProps) {
  return (
    <Card className="h-100">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          <Link to={`/decks/${deck.id}`} className={`text-reset ${styles.title ?? ''}`}>
            {deck.title}
          </Link>
        </Card.Title>
        {deck.description !== '' && <Card.Text>{deck.description}</Card.Text>}
        <Badge bg="secondary" className="me-2">
          {deck.card_count} {deck.card_count === 1 ? 'card' : 'cards'}
        </Badge>
        <Badge bg={deck.due_count > 0 ? 'primary' : 'secondary'}>{deck.due_count} due</Badge>
        <div className="d-flex gap-2 mt-3">
          {deck.due_count > 0 && (
            <Link
              to={`/decks/${deck.id}/review`}
              className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
              aria-label={`Review ${deck.title}`}
            >
              <Play size={16} aria-hidden="true" />
              Review
            </Link>
          )}
          <Button
            variant="outline-secondary"
            size="sm"
            aria-label={`Edit ${deck.title}`}
            title="Edit"
            onClick={onEdit}
          >
            <Pencil size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="outline-danger"
            size="sm"
            aria-label={`Delete ${deck.title}`}
            title="Delete"
            onClick={onDelete}
          >
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      </Card.Body>
    </Card>
  );
}
