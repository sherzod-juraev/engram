import { Badge, ListGroup } from 'react-bootstrap';

import { days, formatMoment, GRADE_BADGES } from './format';
import type { Review } from './types';

/** One review of the history: the grade, the moment and what it changed. */
export function ReviewItem({ review }: { review: Review }) {
  const { label, color } = GRADE_BADGES[review.grade];

  return (
    <ListGroup.Item as="li">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <Badge bg={color}>{label}</Badge>
        <time dateTime={review.reviewed_at} className="small text-body-secondary">
          {formatMoment(review.reviewed_at)}
        </time>
      </div>
      <dl className="d-flex flex-wrap column-gap-4 row-gap-1 mb-0 small">
        <div>
          <dt className="d-inline fw-normal text-body-secondary">Interval: </dt>
          <dd className="d-inline mb-0">
            {days(review.interval_days_before)} → {days(review.interval_days_after)}
          </dd>
        </div>
        <div>
          <dt className="d-inline fw-normal text-body-secondary">Ease factor: </dt>
          <dd className="d-inline mb-0">
            {review.ease_factor_before.toFixed(2)} → {review.ease_factor_after.toFixed(2)}
          </dd>
        </div>
      </dl>
    </ListGroup.Item>
  );
}
