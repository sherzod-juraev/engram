import { Alert, Button, Card as BootstrapCard, ListGroup, Spinner } from 'react-bootstrap';
import { Navigate, useParams } from 'react-router';

import { ApiError } from '../../shared/api/errors';
import { Breadcrumbs } from '../../shared/components/Breadcrumbs';
import { EmptyState } from '../../shared/components/EmptyState';
import { Markdown } from '../../shared/components/Markdown';
import { PageControls } from '../../shared/pagination/PageControls';
import { usePageParam } from '../../shared/pagination/usePageParam';
import { useCard } from '../cards/useCard';
import { useDeck } from '../decks/useDeck';
import { DueExplanation } from './DueExplanation';
import { ForgettingCurve } from './ForgettingCurve';
import { ReviewItem } from './ReviewItem';
import { useReviewHistory } from './useReviewHistory';

function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The history of one card (`/cards/:cardId/history`): the front of the card and its reviews, one
 * page at a time, the newest first. The card tells the deck, whose title is in the breadcrumbs.
 */
export function HistoryPage() {
  const cardId = useParams().cardId ?? '';
  const [page, goToPage] = usePageParam();
  const card = useCard(cardId);
  const deckId = card.data?.deck_id ?? '';
  const deck = useDeck(deckId);
  const history = useReviewHistory(cardId, page);

  if (isNotFound(card.error) || isNotFound(history.error)) {
    return (
      <>
        <Breadcrumbs items={[{ label: 'Decks', to: '/decks' }, { label: 'Card not found' }]} />
        <h1 className="mb-4">Card not found</h1>
        <p>The card was not found. It may have been deleted.</p>
      </>
    );
  }

  if (card.data === undefined || history.data === undefined) {
    const error = card.error ?? history.error;
    if (error === null) {
      return (
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading the history...</span>
        </Spinner>
      );
    }
    return (
      <>
        <h1 className="mb-4">History</h1>
        <Alert variant="danger">
          <p>We could not load the history: {error.message}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void card.refetch();
              void history.refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      </>
    );
  }

  const { data } = history;

  // A page after the last one is not an error of the backend, so the last page is opened.
  const lastPage = Math.max(data.total_pages, 1);
  if (!history.isPlaceholderData && page > lastPage) {
    const address = `/cards/${cardId}/history`;
    return (
      <Navigate to={lastPage === 1 ? address : `${address}?page=${String(lastPage)}`} replace />
    );
  }

  return (
    <div className="mx-auto" style={{ maxWidth: '42rem' }}>
      <Breadcrumbs
        items={[
          { label: 'Decks', to: '/decks' },
          { label: deck.data?.title ?? 'Deck', to: `/decks/${deckId}` },
          { label: 'History' },
        ]}
      />
      <h1 className="mb-4">Card history</h1>
      <BootstrapCard className="mb-4">
        <BootstrapCard.Body className="text-break">
          <BootstrapCard.Subtitle className="text-muted small mb-2">Front</BootstrapCard.Subtitle>
          <Markdown text={card.data.front} />
        </BootstrapCard.Body>
      </BootstrapCard>
      <DueExplanation cardId={cardId} />
      <ForgettingCurve cardId={cardId} />
      {data.items.length === 0 ? (
        <EmptyState title="This card has not been reviewed yet.">
          <p>Each grade that you give in a review appears here.</p>
        </EmptyState>
      ) : (
        <ListGroup as="ul" className="mb-3" aria-label="Reviews of the card">
          {data.items.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ListGroup>
      )}
      <PageControls
        label="Pages of reviews"
        page={data.page}
        totalPages={data.total_pages}
        previousPage={data.previous_page}
        nextPage={data.next_page}
        isLoading={history.isPlaceholderData}
        onGoToPage={goToPage}
      />
    </div>
  );
}
