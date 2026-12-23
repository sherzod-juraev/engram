import { Alert, Button, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router';

import { ApiError } from '../../shared/api/errors';
import { Breadcrumbs } from '../../shared/components/Breadcrumbs';
import { EmptyState } from '../../shared/components/EmptyState';
import { useDeck } from '../decks/useDeck';
import { ReviewCard } from './ReviewCard';
import { useDueCards } from './useDueCards';

function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The review of the due cards of one deck, one card at a time.
 *
 * The server says which cards are due. The page shows the first of them, and after a grade the
 * list is read again, so the next card comes to the front. The page keeps no queue of its own and
 * computes no due date: the scheduler of the backend does that.
 */
export function ReviewPage() {
  const deckId = useParams().deckId ?? '';
  const deck = useDeck(deckId);
  const due = useDueCards(deckId);

  const breadcrumbs = (
    <Breadcrumbs
      items={[
        { label: 'Decks', to: '/decks' },
        { label: deck.data?.title ?? 'Cards', to: `/decks/${deckId}` },
        { label: 'Review' },
      ]}
    />
  );

  if (isNotFound(deck.error) || isNotFound(due.error)) {
    return (
      <>
        <Breadcrumbs items={[{ label: 'Decks', to: '/decks' }, { label: 'Deck not found' }]} />
        <h1 className="mb-4">Deck not found</h1>
        <p>The deck was not found. It may have been deleted.</p>
      </>
    );
  }

  const heading = <h1 className="mb-4">Review: {deck.data?.title ?? 'cards'}</h1>;

  // An error comes first, also when an older list is in the cache: that list may still start with
  // the card that was just graded, and a second grade would move its due date twice.
  if (due.error !== null) {
    return (
      <>
        {breadcrumbs}
        {heading}
        <Alert variant="danger">
          <p>We could not load the due cards: {due.error.message}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void due.refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      </>
    );
  }

  if (deck.isPending || due.isPending) {
    return (
      <>
        {breadcrumbs}
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading the review...</span>
        </Spinner>
      </>
    );
  }

  const card = due.data[0];

  return (
    // A narrow column in the middle, so the eyes and the mouse travel less.
    <div className="mx-auto" style={{ maxWidth: '42rem' }}>
      {breadcrumbs}
      {heading}
      {card === undefined ? (
        <EmptyState title="No card of this deck is due now.">
          <p>Come back later, or add new cards to this deck.</p>
          <Link to={`/decks/${deckId}`} className="btn btn-primary">
            Back to the deck
          </Link>
        </EmptyState>
      ) : (
        <ReviewCard key={`${card.id}:${card.due}`} card={card} />
      )}
    </div>
  );
}
