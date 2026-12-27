import { useRef, useState } from 'react';
import { Alert, Button, Card as BootstrapCard, Col, Row } from 'react-bootstrap';

import { Markdown } from '../../shared/components/Markdown';
import type { Card } from '../cards/types';
import type { Grade } from './types';
import { useReviewKeys } from './useReviewKeys';
import { useReviewCard } from './useReviewCard';

/** The four grades with their labels and colors, from the worst answer to the best. */
const GRADES: { grade: Grade; label: string; variant: string }[] = [
  { grade: 'again', label: 'Again', variant: 'outline-danger' },
  { grade: 'hard', label: 'Hard', variant: 'outline-warning' },
  { grade: 'good', label: 'Good', variant: 'outline-primary' },
  { grade: 'easy', label: 'Easy', variant: 'outline-success' },
];

/** The name of a key next to its action. A narrow screen is a touch screen, so it hides it. */
function KeyHint({ children }: { children: string }) {
  return (
    <span className="d-none d-sm-inline ms-2 small opacity-75" aria-hidden="true">
      {children}
    </span>
  );
}

/**
 * One card under review: the front, then on request the back and the four grades. Space shows the
 * answer, and the keys 1 to 4 give the grades in the order of the buttons.
 *
 * Whether the answer is shown is state of the screen only, and the backend never learns it. The
 * page gives every card its own component, so the next card starts with its answer hidden.
 */
export function ReviewCard({ card }: { card: Card }) {
  const [isAnswerShown, setAnswerShown] = useState(false);
  const mutation = useReviewCard(card.deck_id);
  // `isPending` reaches the screen a moment after a grade is sent, and a second key press can come
  // before that. A ref changes at once, so it lets only one grade through.
  const isSent = useRef(false);

  function showAnswer() {
    setAnswerShown(true);
  }

  function sendGrade(grade: Grade) {
    if (isSent.current) {
      return;
    }
    isSent.current = true;
    mutation.mutate(
      { cardId: card.id, grade },
      {
        onError: () => {
          isSent.current = false;
        },
      },
    );
  }

  useReviewKeys({
    isAnswerShown,
    onShowAnswer: showAnswer,
    onGrade: (index) => {
      const chosen = GRADES[index];
      if (chosen !== undefined) {
        sendGrade(chosen.grade);
      }
    },
  });

  return (
    <>
      {mutation.error !== null && (
        <Alert variant="danger">The grade was not saved: {mutation.error.message}.</Alert>
      )}
      {/* The class arrives with the answer, so the card turns once, and a new card does not turn. */}
      <BootstrapCard className={`mb-3 shadow-sm ${isAnswerShown ? 'card-turn' : ''}`}>
        <BootstrapCard.Body className="p-4 text-break" style={{ minHeight: '16rem' }}>
          <BootstrapCard.Subtitle className="text-muted small mb-2">Front</BootstrapCard.Subtitle>
          <div className="fs-4 mb-3">
            <Markdown text={card.front} />
          </div>
          {isAnswerShown && (
            <>
              <hr />
              <BootstrapCard.Subtitle className="text-muted small mb-2">
                Back
              </BootstrapCard.Subtitle>
              <div className="fs-4">
                <Markdown text={card.back} />
              </div>
            </>
          )}
        </BootstrapCard.Body>
      </BootstrapCard>
      {isAnswerShown ? (
        <Row xs={2} sm={4} className="g-2">
          {GRADES.map(({ grade, label, variant }, index) => (
            <Col key={grade}>
              <Button
                variant={variant}
                size="lg"
                className="w-100"
                aria-keyshortcuts={String(index + 1)}
                disabled={mutation.isPending}
                onClick={() => {
                  sendGrade(grade);
                }}
              >
                {label}
                <KeyHint>{String(index + 1)}</KeyHint>
              </Button>
            </Col>
          ))}
        </Row>
      ) : (
        <Button size="lg" className="w-100" aria-keyshortcuts="Space" onClick={showAnswer}>
          Show answer
          <KeyHint>Space</KeyHint>
        </Button>
      )}
    </>
  );
}
