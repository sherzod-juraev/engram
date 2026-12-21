import { Badge, Card } from 'react-bootstrap';

import type { DeckSummary } from './types';

/** One deck: the title, the description, the number of cards and the number of due cards. */
export function DeckCard({ deck }: { deck: DeckSummary }) {
  return (
    <Card className="h-100">
      <Card.Body>
        <Card.Title as="h2" className="h5">
          {deck.title}
        </Card.Title>
        {deck.description !== '' && <Card.Text>{deck.description}</Card.Text>}
        <Badge bg="secondary" className="me-2">
          {deck.card_count} {deck.card_count === 1 ? 'card' : 'cards'}
        </Badge>
        <Badge bg={deck.due_count > 0 ? 'primary' : 'secondary'}>{deck.due_count} due</Badge>
      </Card.Body>
    </Card>
  );
}
