import type { DayCount } from './types';

/** "Dec 25". The date is a day in UTC, so it is also written in UTC and never moves a day. */
function shortDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * One bar for each day, drawn with plain elements. The height of a bar is its share of the busiest
 * day. The bars are hidden from a screen reader, which reads the table with the same numbers.
 */
export function ReviewsChart({ days }: { days: DayCount[] }) {
  const busiest = Math.max(0, ...days.map((day) => day.count));
  const first = days[0];
  const last = days.at(-1);

  return (
    <figure className="mb-0">
      <figcaption className="d-flex flex-wrap justify-content-between gap-2 mb-2">
        <span className="fw-semibold">Reviews per day, last {days.length} days (UTC)</span>
        <span className="small text-body-secondary">Busiest day: {busiest}</span>
      </figcaption>
      {busiest === 0 ? (
        <p className="text-body-secondary mb-0">No reviews in this period.</p>
      ) : (
        <>
          <div className="reviews-chart" aria-hidden="true">
            {days.map((day) => (
              <div key={day.date} className="reviews-chart-day" title={`${day.date}: ${day.count}`}>
                <div
                  className="reviews-chart-bar"
                  style={{ height: `${(day.count / busiest) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div
            className="d-flex justify-content-between small text-body-secondary mt-1"
            aria-hidden="true"
          >
            <span>{first && shortDate(first.date)}</span>
            <span>{last && shortDate(last.date)}</span>
          </div>
          {/* The wrapper is hidden and not the table: a table ignores a width of one pixel. */}
          <div className="visually-hidden">
            <table>
              <caption>Reviews per day</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Reviews</th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day.date}>
                    <th scope="row">{day.date}</th>
                    <td>{day.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </figure>
  );
}
