import { Play, Plus } from 'lucide-react';
import { useState } from 'react';
import { Alert, Button, Col, Row, Spinner } from 'react-bootstrap';
import { Link, Navigate, useParams } from 'react-router';

import { ApiError } from '../../shared/api/errors';
import { Breadcrumbs } from '../../shared/components/Breadcrumbs';
import { EmptyState } from '../../shared/components/EmptyState';
import { PageControls } from '../../shared/pagination/PageControls';
import { usePageParam } from '../../shared/pagination/usePageParam';
import { useDeck } from '../decks/useDeck';
import { CardItem } from './CardItem';
import { CreateCardModal } from './CreateCardModal';
import { DeleteCardModal } from './DeleteCardModal';
import { EditCardModal } from './EditCardModal';
import type { Card } from './types';
import { useCards } from './useCards';

/** The dialog that is open, with the card that it is about, if it is about one. */
type OpenDialog = { kind: 'create' } | { kind: 'edit' | 'delete'; card: Card };

function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * The cards of one deck, one page at a time, with a button that opens the dialog for new cards.
 *
 * The deck comes from the address (`/decks/:deckId`), and the page number from the query string
 * (`?page=2`), in the same way as on the page of the decks. The title of the deck and its cards
 * are two separate queries that run at the same time. The feature `cards` reads from the feature
 * `decks` (the title), and `decks` never reads from `cards`.
 */
export function CardsPage() {
  // The route always has the parameter. The empty text only satisfies the type, and the queries
  // stay off for it.
  const deckId = useParams().deckId ?? '';
  const [page, goToPage] = usePageParam();
  const deck = useDeck(deckId);
  const cards = useCards(deckId, page);
  // The page owns the dialog, because a new read of the list can remove the card behind it.
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  function openCreateDialog() {
    setDialog({ kind: 'create' });
  }

  function closeDialog() {
    setDialog(null);
  }

  // A foreign deck and an unknown deck give the same 404, and so does the list of its cards.
  if (isNotFound(deck.error) || isNotFound(cards.error)) {
    return (
      <>
        <Breadcrumbs items={[{ label: 'Decks', to: '/decks' }, { label: 'Deck not found' }]} />
        <h1 className="mb-4">Deck not found</h1>
        <p>The deck was not found. It may have been deleted.</p>
      </>
    );
  }

  const breadcrumbs = (
    <Breadcrumbs
      items={[{ label: 'Decks', to: '/decks' }, { label: deck.data?.title ?? 'Cards' }]}
    />
  );

  if (deck.isPending || cards.isPending) {
    return (
      <>
        {breadcrumbs}
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading cards...</span>
        </Spinner>
      </>
    );
  }

  if (cards.data === undefined) {
    return (
      <>
        {breadcrumbs}
        <h1 className="mb-4">{deck.data?.title ?? 'Cards'}</h1>
        <Alert variant="danger">
          <p>We could not load the cards: {cards.error?.message ?? 'unknown error'}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void cards.refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      </>
    );
  }

  const { data } = cards;

  // A page after the last one is not an error of the backend: the user may have deleted cards
  // while the page was open. The old page is still shown while the new one loads, so this waits.
  const lastPage = Math.max(data.total_pages, 1);
  if (!cards.isPlaceholderData && page > lastPage) {
    const address = `/decks/${deckId}`;
    return (
      <Navigate to={lastPage === 1 ? address : `${address}?page=${String(lastPage)}`} replace />
    );
  }

  return (
    <>
      {breadcrumbs}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="mb-0 text-break">{deck.data?.title ?? 'Cards'}</h1>
        {/* The create button is at the right end, as on the page of the decks. */}
        <div className="d-flex flex-wrap justify-content-end gap-2 ms-auto">
          {data.total > 0 && (
            <Link
              to={`/reviews/${deckId}`}
              className="btn btn-outline-primary d-inline-flex align-items-center gap-1"
            >
              <Play size={16} aria-hidden="true" />
              Review due cards
            </Link>
          )}
          <Button className="d-inline-flex align-items-center gap-1" onClick={openCreateDialog}>
            <Plus size={16} aria-hidden="true" />
            New card
          </Button>
        </div>
      </div>
      {data.items.length === 0 ? (
        <EmptyState title="This deck has no cards yet.">
          <p>A card has a question on the front and the answer on the back.</p>
          <Button variant="outline-primary" onClick={openCreateDialog}>
            Add the first card
          </Button>
        </EmptyState>
      ) : (
        // A card that is open grows alone: the others of its row keep their height.
        <Row
          as="ul"
          xs={1}
          md={2}
          lg={3}
          className="list-unstyled g-3 align-items-start"
          aria-label="Cards of the deck"
        >
          {data.items.map((card) => (
            <Col as="li" key={card.id}>
              <CardItem
                card={card}
                onEdit={() => {
                  setDialog({ kind: 'edit', card });
                }}
                onDelete={() => {
                  setDialog({ kind: 'delete', card });
                }}
              />
            </Col>
          ))}
        </Row>
      )}
      <PageControls
        label="Pages of cards"
        page={data.page}
        totalPages={data.total_pages}
        previousPage={data.previous_page}
        nextPage={data.next_page}
        isLoading={cards.isPlaceholderData}
        onGoToPage={goToPage}
      />
      {dialog?.kind === 'create' && (
        // The key gives every deck its own dialog, so typed text never moves to another deck.
        <CreateCardModal
          key={deckId}
          deckId={deckId}
          onClose={closeDialog}
          onCreated={() => {
            // The new card is the newest, so it is first on page 1.
            if (page !== 1) {
              goToPage(1);
            }
          }}
        />
      )}
      {dialog?.kind === 'edit' && <EditCardModal card={dialog.card} onClose={closeDialog} />}
      {dialog?.kind === 'delete' && <DeleteCardModal card={dialog.card} onClose={closeDialog} />}
    </>
  );
}
