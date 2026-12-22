import { useState } from 'react';
import { Alert, Button, Card as BootstrapCard } from 'react-bootstrap';

import type { Card } from '../cards/types';
import type { Grade } from './types';
import { useReviewCard } from './useReviewCard';

/** The four grades with their labels and colors, from the worst answer to the best. */
const GRADES: { grade: Grade; label: string; variant: string }[] = [
  { grade: 'again', label: 'Again', variant: 'outline-danger' },
  { grade: 'hard', label: 'Hard', variant: 'outline-warning' },
  { grade: 'good', label: 'Good', variant: 'outline-primary' },
  { grade: 'easy', label: 'Easy', variant: 'outline-success' },
];

/**
 * One card under review: the front, then on request the back and the four grades.
 *
 * Whether the answer is shown is state of the screen only, and the backend never learns it. The
 * page gives every card its own component, so the next card starts with its answer hidden.
 */
export function ReviewCard({ card }: { card: Card }) {
  const [isAnswerShown, setAnswerShown] = useState(false);
  const mutation = useReviewCard(card.deck_id);

  return (
    <>
      {mutation.error !== null && (
        <Alert variant="danger">The grade was not saved: {mutation.error.message}.</Alert>
      )}
      <BootstrapCard className="mb-3">
        <BootstrapCard.Body className="text-break" style={{ whiteSpace: 'pre-line' }}>
          <BootstrapCard.Subtitle className="text-muted small mb-1">Front</BootstrapCard.Subtitle>
          <BootstrapCard.Text className="fs-5">{card.front}</BootstrapCard.Text>
          {isAnswerShown && (
            <>
              <hr />
              <BootstrapCard.Subtitle className="text-muted small mb-1">
                Back
              </BootstrapCard.Subtitle>
              <BootstrapCard.Text className="fs-5 mb-0">{card.back}</BootstrapCard.Text>
            </>
          )}
        </BootstrapCard.Body>
      </BootstrapCard>
      {isAnswerShown ? (
        <div className="d-flex flex-wrap gap-2">
          {GRADES.map(({ grade, label, variant }) => (
            <Button
              key={grade}
              variant={variant}
              disabled={mutation.isPending}
              onClick={() => {
                mutation.mutate({ cardId: card.id, grade });
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      ) : (
        <Button
          onClick={() => {
            setAnswerShown(true);
          }}
        >
          Show answer
        </Button>
      )}
    </>
  );
}
