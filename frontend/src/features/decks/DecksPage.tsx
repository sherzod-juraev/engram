import { useState } from 'react';
import { Alert, Button, Col, Row, Spinner } from 'react-bootstrap';
import { Navigate, useSearchParams } from 'react-router';

import { DeckCard } from './DeckCard';
import { DeckForm } from './DeckForm';
import { DeleteDeckModal } from './DeleteDeckModal';
import { EditDeckModal } from './EditDeckModal';
import type { DeckSummary } from './types';
import { useDeckSummaries } from './useDeckSummaries';

/** Read the page number from the address. Anything that is not a whole number from 1 is page 1. */
function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** The dialog that is open, with the deck that it is about. */
interface OpenDialog {
  kind: 'edit' | 'delete';
  deck: DeckSummary;
}

/**
 * The decks of the logged-in user, one page at a time.
 *
 * A form on top creates a deck, and then the list shows page 1. Each card can open a dialog to
 * edit or to delete its deck. The dialog is kept here and not in the card, because a new read of
 * the list can remove a card (a deck deleted elsewhere) while its dialog still shows a message.
 *
 * The number of the page is in the address (`/decks?page=2`), so a reload, the Back button and a
 * copied link all lead to the same page. The buttons follow `previous_page` and `next_page` of
 * the backend, which are null when there is no such page.
 */
export function DecksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));
  const { data, error, isPending, isPlaceholderData, refetch } = useDeckSummaries(page);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  // Page 1 has no `page` in its address, so /decks and /decks?page=1 do not both exist.
  function goToPage(target: number) {
    setSearchParams(target === 1 ? {} : { page: String(target) });
  }

  function closeDialog() {
    setDialog(null);
  }

  if (isPending) {
    return (
      <>
        <h1 className="mb-4">Decks</h1>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading decks...</span>
        </Spinner>
      </>
    );
  }

  if (data === undefined) {
    return (
      <>
        <h1 className="mb-4">Decks</h1>
        <Alert variant="danger">
          <p>We could not load your decks: {error?.message ?? 'unknown error'}.</p>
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

  // A page after the last one is not an error of the backend, but the user may have deleted decks
  // while the page was open. The old page is still shown while the new one loads, so this waits.
  const lastPage = Math.max(data.total_pages, 1);
  if (!isPlaceholderData && page > lastPage) {
    return <Navigate to={lastPage === 1 ? '/decks' : `/decks?page=${String(lastPage)}`} replace />;
  }

  return (
    <>
      <h1 className="mb-4">Decks</h1>
      {/* The new deck is the newest, so it is first on page 1. */}
      <DeckForm
        onCreated={() => {
          goToPage(1);
        }}
      />
      {data.items.length === 0 ? (
        <p>You have no decks yet.</p>
      ) : (
        <Row as="ul" xs={1} md={2} lg={3} className="g-3 list-unstyled">
          {data.items.map((deck) => (
            <Col as="li" key={deck.id}>
              <DeckCard
                deck={deck}
                onEdit={() => {
                  setDialog({ kind: 'edit', deck });
                }}
                onDelete={() => {
                  setDialog({ kind: 'delete', deck });
                }}
              />
            </Col>
          ))}
        </Row>
      )}
      {data.total_pages > 1 && (
        <nav aria-label="Pages of decks" className="d-flex align-items-center gap-3 mt-4">
          <Button
            variant="outline-secondary"
            disabled={data.previous_page === null || isPlaceholderData}
            onClick={() => {
              if (data.previous_page !== null) {
                goToPage(data.previous_page);
              }
            }}
          >
            Previous
          </Button>
          <span>
            Page {data.page} of {data.total_pages}
          </span>
          <Button
            variant="outline-secondary"
            disabled={data.next_page === null || isPlaceholderData}
            onClick={() => {
              if (data.next_page !== null) {
                goToPage(data.next_page);
              }
            }}
          >
            Next
          </Button>
        </nav>
      )}
      {dialog?.kind === 'edit' && <EditDeckModal deck={dialog.deck} onClose={closeDialog} />}
      {dialog?.kind === 'delete' && <DeleteDeckModal deck={dialog.deck} onClose={closeDialog} />}
    </>
  );
}
