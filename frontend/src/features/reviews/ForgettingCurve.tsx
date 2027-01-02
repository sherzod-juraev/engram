import { Card as BootstrapCard } from 'react-bootstrap';

import { days } from './format';
import { daysSince, estimateRecall, RECALL_AT_DUE } from './recall';
import { useExplanation } from './useExplanation';

// The drawing has its own coordinates. The browser scales it to the width of the block.
const WIDTH = 320;
const HEIGHT = 160;
const LEFT = 36;
const RIGHT = 8;
const TOP = 8;
const BOTTOM = 22;
const STEPS = 60;

function percent(chance: number): string {
  return `${String(Math.round(chance * 100))}%`;
}

/** The height of a chance in the drawing. SVG counts from the top. */
function toY(chance: number): number {
  return TOP + (1 - chance) * (HEIGHT - TOP - BOTTOM);
}

interface CurveProps {
  intervalDays: number;
  /** The days since the review that set the interval. */
  elapsedDays: number;
}

function Curve({ intervalDays, elapsedDays }: CurveProps) {
  // Two intervals show what happens after the due date. A card that is later than that widens it.
  const range = Math.max(2 * intervalDays, elapsedDays);
  const toX = (day: number) => LEFT + (day / range) * (WIDTH - LEFT - RIGHT);
  const points = Array.from({ length: STEPS + 1 }, (_, step) => {
    const day = (range * step) / STEPS;
    return `${String(toX(day))},${String(toY(estimateRecall(day, intervalDays)))}`;
  }).join(' ');
  const today = estimateRecall(elapsedDays, intervalDays);

  return (
    <figure className="mb-0">
      <svg
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        className="w-100"
        style={{ maxWidth: '30rem' }}
        role="img"
        aria-label={`Estimated recall over time. Today it is about ${percent(today)}.`}
      >
        {[0, 0.5, 1].map((chance) => (
          <g key={chance}>
            <line
              x1={LEFT}
              x2={WIDTH - RIGHT}
              y1={toY(chance)}
              y2={toY(chance)}
              stroke="var(--bs-border-color)"
            />
            <text
              x={LEFT - 6}
              y={toY(chance) + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--bs-secondary-color)"
            >
              {percent(chance)}
            </text>
          </g>
        ))}
        <line
          x1={toX(intervalDays)}
          x2={toX(intervalDays)}
          y1={TOP}
          y2={toY(0)}
          stroke="var(--bs-secondary-color)"
          strokeDasharray="4 3"
        />
        <polyline points={points} fill="none" stroke="var(--bs-link-color)" strokeWidth="2" />
        <circle
          cx={toX(elapsedDays)}
          cy={toY(today)}
          r="5"
          fill="var(--bs-link-color)"
          stroke="var(--bs-body-bg)"
          strokeWidth="2"
        >
          <title>{`Today: about ${percent(today)}`}</title>
        </circle>
        <text x={LEFT} y={HEIGHT - 6} fontSize="11" fill="var(--bs-secondary-color)">
          Last review
        </text>
        <text
          x={WIDTH - RIGHT}
          y={HEIGHT - 6}
          textAnchor="end"
          fontSize="11"
          fill="var(--bs-secondary-color)"
        >
          {`${String(Math.round(range))} days later`}
        </text>
      </svg>
      <figcaption className="small">
        <p className="mb-1">
          The dot is today, about <strong>{percent(today)}</strong>. The dashed line is the due
          date, {days(intervalDays)} after the last review.
        </p>
        <p className="text-body-secondary mb-0">
          This is an estimate and not a measurement of your memory. It assumes a chance of{' '}
          {percent(RECALL_AT_DUE)} on the due date.
        </p>
      </figcaption>
    </figure>
  );
}

/**
 * The block "Estimated recall" of the history page. A card without a review has no curve. The
 * block above shows the loading and the errors of the same query, so this one shows nothing then.
 */
export function ForgettingCurve({ cardId }: { cardId: string }) {
  const review = useExplanation(cardId).data?.last_review;

  if (review === undefined || review === null) {
    return null;
  }

  return (
    <BootstrapCard as="section" className="mb-4" aria-labelledby="forgetting-curve-title">
      <BootstrapCard.Body>
        <h2 id="forgetting-curve-title" className="h6">
          Estimated recall
        </h2>
        <Curve
          intervalDays={review.interval_days_after}
          elapsedDays={daysSince(review.reviewed_at)}
        />
      </BootstrapCard.Body>
    </BootstrapCard>
  );
}
