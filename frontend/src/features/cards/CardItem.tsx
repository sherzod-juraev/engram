import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Card as BootstrapCard } from 'react-bootstrap';

import { ActionsMenu } from '../../shared/components/ActionsMenu';
import type { Card } from './types';

interface CardItemProps {
  card: Card;
  onEdit: () => void;
  onDelete: () => void;
}

/** True when a box cuts its text. Only the browser knows it, because it depends on the width. */
function isCut(element: HTMLElement | null): boolean {
  return element !== null && element.scrollHeight > element.clientHeight + 1;
}

/**
 * One card with both of its sides. The list that manages cards shows the answer too, because
 * the user must see both sides to check or to change a card. The review page shows the front
 * first and the back after the user answers.
 *
 * The front has room for two lines and the back for three, so the cards of the grid are equally high. A longer text is
 * cut, and only then the card has the button Show more. The text keeps its line breaks
 * (`pre-line`) and breaks a very long word. The menu only reports the click; the page owns the
 * dialogs.
 */
export function CardItem({ card, onEdit, onDelete }: CardItemProps) {
  const front = useRef<HTMLParagraphElement>(null);
  const back = useRef<HTMLParagraphElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [isLong, setLong] = useState(false);
  // A screen reader says which card a button belongs to. A front can be long, so it is cut.
  const name = card.front.slice(0, 40);
  const side = isOpen ? 'card-side' : 'card-side card-side-cut';

  // Measured before the browser paints, and again when the width changes. An open card cuts
  // nothing, so it keeps the last answer and its button stays.
  useLayoutEffect(() => {
    if (isOpen) return;
    function measure() {
      setLong(isCut(front.current) || isCut(back.current));
    }
    measure();
    // The test environment has no ResizeObserver.
    if (typeof ResizeObserver === 'undefined' || front.current === null) return;
    const observer = new ResizeObserver(measure);
    observer.observe(front.current);
    return () => {
      observer.disconnect();
    };
  }, [isOpen, card.front, card.back]);

  return (
    <BootstrapCard className="flash-card">
      <BootstrapCard.Body className="d-flex flex-column">
        <div className="card-sides text-break" style={{ whiteSpace: 'pre-line', minWidth: 0 }}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
            <div className="card-menu">
              <ActionsMenu name={name} onEdit={onEdit} onDelete={onDelete} />
            </div>
          </div>
          <BootstrapCard.Text ref={front} className={`${side} card-side-front`}>
            {card.front}
          </BootstrapCard.Text>
          <BootstrapCard.Subtitle className="text-muted small mb-1">Back</BootstrapCard.Subtitle>
          <BootstrapCard.Text ref={back} className={`${side} mb-0`}>
            {card.back}
          </BootstrapCard.Text>
        </div>
        {/* The line stays also without the button, so that the cards are equally high. */}
        <div className="card-more mt-2">
          {isLong && (
            <Button
              variant="link"
              size="sm"
              className="p-0"
              aria-expanded={isOpen}
              aria-label={`${isOpen ? 'Show less' : 'Show more'} of ${name}`}
              onClick={() => {
                setOpen(!isOpen);
              }}
            >
              {isOpen ? 'Show less' : 'Show more'}
            </Button>
          )}
        </div>
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
