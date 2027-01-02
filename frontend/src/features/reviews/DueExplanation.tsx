import { Alert, Button, Card as BootstrapCard, Spinner } from 'react-bootstrap';

import { days, formatMoment, GRADE_BADGES } from './format';
import type { Explanation, IntervalRule, Review } from './types';
import { useExplanation } from './useExplanation';

/** What the rule did, in one sentence. Every number comes from the review, not from the rule. */
function describeRule(rule: Exclude<IntervalRule, 'new'>, review: Review): string {
  const interval = days(review.interval_days_after);

  switch (rule) {
    case 'first_pass':
      return `It was the first pass in a row, which gives a fixed interval of ${interval}.`;
    case 'second_pass':
      return `It was the second pass in a row, which gives a fixed interval of ${interval}.`;
    case 'multiplied':
      // The backend rounds the product to whole days, so the sign is not "equals".
      return (
        `It was pass number ${String(review.repetitions_after)} in a row, so the interval grew: ` +
        `${days(review.interval_days_before)} × ${review.ease_factor_after.toFixed(2)} ≈ ${interval}.`
      );
    case 'lapse':
      return `The count of passes started again, and the interval went back to ${interval}.`;
  }
}

function isPast(moment: string): boolean {
  return new Date(moment).getTime() <= Date.now();
}

function ExplanationText({ explanation }: { explanation: Explanation }) {
  const { due, rule, last_review: review } = explanation;

  return (
    <>
      <p className="mb-2">
        {rule === 'new' || review === null
          ? 'This card is new. It has been due since it was created.'
          : `You graded this card ${GRADE_BADGES[review.grade].label} on ${formatMoment(
              review.reviewed_at,
            )}. ${describeRule(rule, review)}`}
      </p>
      <p className="fw-semibold mb-0">
        {isPast(due) ? 'It is due now.' : `It is due on ${formatMoment(due)}.`}
      </p>
    </>
  );
}

/**
 * The block "Why this due date?" of the history page. It has its own query and its own error, so
 * the history stays on the screen when the explanation cannot be read.
 */
export function DueExplanation({ cardId }: { cardId: string }) {
  const { data, error, refetch } = useExplanation(cardId);

  return (
    <BootstrapCard as="section" className="mb-4" aria-labelledby="due-explanation-title">
      <BootstrapCard.Body>
        <h2 id="due-explanation-title" className="h6">
          Why this due date?
        </h2>
        {data !== undefined ? (
          <ExplanationText explanation={data} />
        ) : error === null ? (
          <Spinner animation="border" size="sm" role="status">
            <span className="visually-hidden">Loading the explanation...</span>
          </Spinner>
        ) : (
          <Alert variant="danger" className="mb-0">
            We could not load the explanation: {error.message}.{' '}
            <Button
              variant="link"
              className="alert-link p-0 align-baseline"
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          </Alert>
        )}
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
