import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Alert, Button, Col, Row, Spinner } from 'react-bootstrap';
import { Navigate } from 'react-router';

import { EmptyState } from '../../shared/components/EmptyState';
import { PageControls } from '../../shared/pagination/PageControls';
import { usePageParam } from '../../shared/pagination/usePageParam';

import { CreateDeckModal } from './CreateDeckModal';
import { DeckCard } from './DeckCard';
import { DeleteDeckModal } from './DeleteDeckModal';
import { EditDeckModal } from './EditDeckModal';
import type { DeckSummary } from './types';
import { useDeckSummaries } from './useDeckSummaries';

/** The dialog that is open, with the deck that it is about, if it is about one. */
type OpenDialog = { kind: 'create' } | { kind: 'edit' | 'delete'; deck: DeckSummary };

/**
 * The decks of the logged-in user, one page at a time.
 *
 * A button beside the title opens the dialog that creates a deck, and then the list shows page 1.
 * Each card can open a dialog to edit or to delete its deck. The dialog is kept here and not in the card, because a new read of
 * the list can remove a card (a deck deleted elsewhere) while its dialog still shows a message.
 *
 * The number of the page is in the address (`/decks?page=2`), so a reload, the Back button and a
 * copied link all lead to the same page. The buttons follow `previous_page` and `next_page` of
 * the backend, which are null when there is no such page.
 */
export function DecksPage() {
  const [page, goToPage] = usePageParam();
  const { data, error, isPending, isPlaceholderData, refetch } = useDeckSummaries(page);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  function openCreateDialog() {
    setDialog({ kind: 'create' });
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
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <h1 className="mb-0">Decks</h1>
        <Button className="d-inline-flex align-items-center gap-1" onClick={openCreateDialog}>
          <Plus size={16} aria-hidden="true" />
          New deck
        </Button>
      </div>
      {data.items.length === 0 ? (
        <EmptyState title="You have no decks yet.">
          <p>A deck holds the cards of one subject.</p>
          <Button variant="outline-primary" onClick={openCreateDialog}>
            Create your first deck
          </Button>
        </EmptyState>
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
      <PageControls
        label="Pages of decks"
        page={data.page}
        totalPages={data.total_pages}
        previousPage={data.previous_page}
        nextPage={data.next_page}
        isLoading={isPlaceholderData}
        onGoToPage={goToPage}
      />
      {dialog?.kind === 'create' && (
        <CreateDeckModal
          onClose={closeDialog}
          // The new deck is the newest, so it is first on page 1.
          onCreated={() => {
            goToPage(1);
          }}
        />
      )}
      {dialog?.kind === 'edit' && <EditDeckModal deck={dialog.deck} onClose={closeDialog} />}
      {dialog?.kind === 'delete' && <DeleteDeckModal deck={dialog.deck} onClose={closeDialog} />}
    </>
  );
}
