import { useLayoutEffect, useRef, useState } from 'react';
import { Button, Card as BootstrapCard } from 'react-bootstrap';

import { ActionsMenu } from '../../shared/components/ActionsMenu';
import { Markdown } from '../../shared/components/Markdown';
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
 * the user must see both sides to check or to change a card.
 *
 * Both sides are Markdown. The front has room for two lines and the back for three, so the cards
 * of the grid are equally high. A higher text is cut and fades out, and only then the card has the
 * button Show more. The menu only reports the click; the page owns the dialogs.
 */
export function CardItem({ card, onEdit, onDelete }: CardItemProps) {
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [cut, setCut] = useState({ front: false, back: false });
  const isLong = cut.front || cut.back;
  // A screen reader says which card a button belongs to. A front can be long, so it is cut.
  const name = card.front
    .replace(/[#*`>]/g, '')
    .trim()
    .slice(0, 40);

  function sideClass(isCutOff: boolean): string {
    if (isOpen) return 'card-side';
    return isCutOff ? 'card-side card-side-cut card-side-faded' : 'card-side card-side-cut';
  }

  // Measured before the browser paints, and again when the width changes. An open card cuts
  // nothing, so it keeps the last answer and its button stays.
  useLayoutEffect(() => {
    if (isOpen) return;
    function measure() {
      setCut({ front: isCut(front.current), back: isCut(back.current) });
    }
    measure();
    // The test environment has no ResizeObserver.
    if (typeof ResizeObserver === 'undefined') return;
    // The content inside each box changes its height when the width changes and when the
    // Markdown library has loaded. The box itself keeps its height.
    const observer = new ResizeObserver(measure);
    for (const box of [front.current, back.current]) {
      if (box?.firstElementChild) observer.observe(box.firstElementChild);
    }
    return () => {
      observer.disconnect();
    };
  }, [isOpen, card.front, card.back]);

  return (
    <BootstrapCard className="flash-card">
      <BootstrapCard.Body className="d-flex flex-column">
        <div className="card-sides text-break" style={{ minWidth: 0 }}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
            <div className="card-menu">
              <ActionsMenu
                name={name}
                historyTo={`/cards/${card.id}/history`}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </div>
          </div>
          <div ref={front} className={`${sideClass(cut.front)} card-side-front mb-3`}>
            <div>
              <Markdown text={card.front} />
            </div>
          </div>
          <BootstrapCard.Subtitle className="text-muted small mb-1">Back</BootstrapCard.Subtitle>
          <div ref={back} className={sideClass(cut.back)}>
            <div>
              <Markdown text={card.back} />
            </div>
          </div>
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
