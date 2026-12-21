import { Alert, Button, Modal } from 'react-bootstrap';

import { describeDeckError } from './formErrors';
import type { DeckSummary } from './types';
import { useDeleteDeck } from './useDeleteDeck';

/** Say what a delete takes away. The cards go with the deck, so the user must know their number. */
function describeLoss(cardCount: number): string {
  if (cardCount === 0) {
    return 'The deck has no cards.';
  }
  return `Its ${String(cardCount)} ${cardCount === 1 ? 'card' : 'cards'} will be deleted too.`;
}

/**
 * A dialog that asks the user to confirm a delete.
 *
 * A delete cannot be undone, so nothing is sent until the user presses Delete. Cancel, the close
 * button and the Escape key send nothing. After a success the dialog closes itself with
 * `onClose`. After a failure it stays open with the message.
 */
export function DeleteDeckModal({ deck, onClose }: { deck: DeckSummary; onClose: () => void }) {
  const mutation = useDeleteDeck();
  const { general } = describeDeckError(mutation.error);

  return (
    <Modal show onHide={onClose} aria-labelledby="delete-deck-heading">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="h5" id="delete-deck-heading">
          Delete deck
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {general !== undefined && <Alert variant="danger">{general}</Alert>}
        <p>
          Delete the deck &quot;{deck.title}&quot;? {describeLoss(deck.card_count)} This cannot be
          undone.
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={mutation.isPending}
          onClick={() => {
            mutation.mutate(deck.id, { onSuccess: onClose });
          }}
        >
          {mutation.isPending ? 'Deleting...' : 'Delete'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
