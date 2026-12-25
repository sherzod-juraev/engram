import { Alert, Button, Card, Col, Row, Spinner } from 'react-bootstrap';

import { ReviewsChart } from './ReviewsChart';
import { useStats } from './useStats';

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <Col>
      <Card className="h-100">
        <Card.Body className="p-3">
          <dt className="small text-body-secondary fw-normal">{label}</dt>
          <dd className="mb-0">
            <span className="fs-3 fw-semibold d-block">{value.toLocaleString('en-US')}</span>
            {note !== undefined && <span className="small text-body-secondary">{note}</span>}
          </dd>
        </Card.Body>
      </Card>
    </Col>
  );
}

/**
 * The totals of the server: a tile for each number and a chart of the reviews. It loads and fails
 * on its own, so the list of the accounts below it works without it.
 */
export function StatsPanel() {
  const { data, error, isPending, refetch } = useStats();

  if (isPending) {
    return (
      <Spinner animation="border" role="status" className="d-block mb-4">
        <span className="visually-hidden">Loading statistics...</span>
      </Spinner>
    );
  }
  if (data === undefined) {
    return (
      <Alert variant="warning">
        <p>We could not load the statistics: {error?.message ?? 'unknown error'}.</p>
        <Button
          variant="outline-secondary"
          size="sm"
          onClick={() => {
            void refetch();
          }}
        >
          Reload statistics
        </Button>
      </Alert>
    );
  }

  const { accounts, reviews } = data;
  return (
    <section aria-label="Statistics" className="mb-4">
      <Row as="dl" xs={2} md={3} lg={5} className="g-2 mb-3">
        <Tile
          label="Accounts"
          value={accounts.total}
          note={`${String(accounts.new_7_days)} new in 7 days, ${String(accounts.new_30_days)} in 30, ${String(accounts.blocked)} blocked`}
        />
        <Tile label="Decks" value={data.decks} />
        <Tile label="Cards" value={data.cards} />
        <Tile
          label="Reviews"
          value={reviews.total}
          note={`${String(reviews.last_7_days)} in 7 days`}
        />
        <Tile label="Active accounts" value={data.active_accounts_7_days} note="in 7 days" />
      </Row>
      <Card>
        <Card.Body>
          <ReviewsChart days={data.reviews_per_day} />
        </Card.Body>
      </Card>
    </section>
  );
}
