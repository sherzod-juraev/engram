import { Card as BootstrapCard } from 'react-bootstrap';

import type { Card } from './types';

/**
 * One card with both of its sides. The list that manages cards shows the answer too, because
 * the user must see both sides to check or to change a card. The review page, which comes later,
 * shows the front first and the back after the user answers.
 *
 * The text keeps its line breaks (`pre-line`) and breaks a very long word, so a card of 2000
 * characters cannot push the page wider than the screen.
 */
export function CardItem({ card }: { card: Card }) {
  return (
    <BootstrapCard>
      <BootstrapCard.Body className="text-break" style={{ whiteSpace: 'pre-line' }}>
        <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
        <BootstrapCard.Text>{card.front}</BootstrapCard.Text>
        <BootstrapCard.Subtitle className="text-muted small mb-1">Back</BootstrapCard.Subtitle>
        <BootstrapCard.Text className="mb-0">{card.back}</BootstrapCard.Text>
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
