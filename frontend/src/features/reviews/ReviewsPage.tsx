import { Play } from 'lucide-react';
import { Alert, Button, Card, Spinner } from 'react-bootstrap';
import { Link, Navigate } from 'react-router';

import { EmptyState } from '../../shared/components/EmptyState';
import { PageControls } from '../../shared/pagination/PageControls';
import { usePageParam } from '../../shared/pagination/usePageParam';
import { useDueDecks } from './useDueDecks';
import { useDueTotals } from './useDueTotals';

/** "1 card" and "2 cards". */
function count(number: number, noun: string): string {
  return `${String(number)} ${noun}${number === 1 ? '' : 's'}`;
}

/**
 * The decks that have a due card, one page at a time, with the number of due cards over all of
 * them. Each deck has a button that starts its review.
 */
export function ReviewsPage() {
  const [page, goToPage] = usePageParam();
  const { data, error, isPending, isPlaceholderData, refetch } = useDueDecks(page);
  // The sentence above the list. The list is complete without it, so a failure is not shown.
  const { data: totals } = useDueTotals();

  if (isPending) {
    return (
      <>
        <h1 className="mb-4">Reviews</h1>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading reviews...</span>
        </Spinner>
      </>
    );
  }

  if (data === undefined) {
    return (
      <>
        <h1 className="mb-4">Reviews</h1>
        <Alert variant="danger">
          <p>We could not load your reviews: {error?.message ?? 'unknown error'}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      </>
    );
  }

  // A review empties decks, so the address can name a page that does not exist any more.
  const lastPage = Math.max(data.total_pages, 1);
  if (!isPlaceholderData && page > lastPage) {
    return (
      <Navigate to={lastPage === 1 ? '/reviews' : `/reviews?page=${String(lastPage)}`} replace />
    );
  }

  return (
    <>
      <h1 className="mb-4">Reviews</h1>
      {data.items.length === 0 ? (
        <EmptyState title="Nothing is due.">
          <p>Come back later, or add new cards.</p>
          <Link to="/decks" className="btn btn-outline-primary">
            Go to your decks
          </Link>
        </EmptyState>
      ) : (
        <>
          {totals !== undefined && totals.due_count > 0 && (
            <p className="text-body-secondary">
              {count(totals.due_count, 'card')} {totals.due_count === 1 ? 'is' : 'are'} due now in{' '}
              {count(totals.deck_count, 'deck')}.
            </p>
          )}
          <ul className="list-unstyled d-flex flex-column gap-3" aria-label="Decks with due cards">
            {data.items.map((deck) => (
              <Card as="li" key={deck.id}>
                <Card.Body className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                  <div>
                    <h2 className="h5 mb-1">
                      <Link to={`/decks/${deck.id}`} className="text-reset title-link">
                        {deck.title}
                      </Link>
                    </h2>
                    <span className="small text-body-secondary">
                      {count(deck.due_count, 'card')} due
                    </span>
                  </div>
                  <Link
                    to={`/decks/${deck.id}/review`}
                    className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                    aria-label={`Review ${deck.title}`}
                  >
                    <Play size={16} aria-hidden="true" />
                    Review
                  </Link>
                </Card.Body>
              </Card>
            ))}
          </ul>
        </>
      )}
      <PageControls
        label="Pages of due decks"
        page={data.page}
        totalPages={data.total_pages}
        previousPage={data.previous_page}
        nextPage={data.next_page}
        isLoading={isPlaceholderData}
        onGoToPage={goToPage}
      />
    </>
  );
}
