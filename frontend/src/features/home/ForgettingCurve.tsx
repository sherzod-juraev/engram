import styles from './HomePage.module.css';

/** The three pieces of the curve: each review starts again at the top and falls more slowly. */
const CURVES = [
  { d: 'M30 30 C60 120 90 150 130 165', delay: '0.8s', opacity: 0.35 },
  { d: 'M130 165 V30 C170 90 205 115 250 128', delay: '1.6s', opacity: 0.65 },
  { d: 'M250 128 V30 C310 60 360 72 425 80', delay: '2.4s', opacity: 1 },
];

const REVIEWS = [
  { x: 130, label: 'review 1', delay: '1.6s' },
  { x: 250, label: 'review 2', delay: '2.4s' },
];

/**
 * A drawing of the idea of spaced repetition. It is not computed from data. The axes are drawn
 * first, then the curve from left to right. The colors follow the theme.
 */
export function ForgettingCurve() {
  return (
    <figure className="border rounded-4 p-3 mb-0">
      <svg
        viewBox="0 0 440 240"
        className="w-100"
        role="img"
        aria-label="Memory falls over time, and each review makes it fall more slowly"
      >
        {['M30 210 V20', 'M30 210 H430'].map((d) => (
          <path
            key={d}
            d={d}
            pathLength="1"
            className={styles.draw}
            fill="none"
            stroke="var(--bs-secondary-color)"
            strokeWidth="1.5"
          />
        ))}
        {CURVES.map((curve) => (
          <path
            key={curve.d}
            d={curve.d}
            pathLength="1"
            className={styles.draw}
            style={{ animationDelay: curve.delay }}
            fill="none"
            stroke="var(--bs-link-color)"
            strokeOpacity={curve.opacity}
            strokeWidth="3"
          />
        ))}
        <g fontSize="12" fill="var(--bs-secondary-color)">
          <text x="36" y="18">
            memory
          </text>
          <text x="425" y="228" textAnchor="end">
            time
          </text>
          {REVIEWS.map((review) => (
            <g key={review.label} className={styles.show} style={{ animationDelay: review.delay }}>
              <circle cx={review.x} cy="30" r="5" fill="var(--bs-link-color)" />
              <text x={review.x} y="228" textAnchor="middle">
                {review.label}
              </text>
            </g>
          ))}
        </g>
      </svg>
      <figcaption className="small text-body-secondary">
        Illustration: each review slows down forgetting.
      </figcaption>
    </figure>
  );
}
