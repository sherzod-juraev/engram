import { Alert, Button, Modal } from 'react-bootstrap';

import { describeCardError } from './formErrors';
import type { Card } from './types';
import { useDeleteCard } from './useDeleteCard';

/**
 * A dialog that asks the user to confirm the delete of a card.
 *
 * A delete cannot be undone, so nothing is sent until the user presses Delete. After a success the
 * dialog closes itself with `onClose`. After a failure it stays open with the message.
 */
export function DeleteCardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  const mutation = useDeleteCard(card.deck_id);
  const { general } = describeCardError(mutation.error);

  return (
    <Modal show onHide={onClose} aria-labelledby="delete-card-heading">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="h5" id="delete-card-heading">
          Delete card
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {general !== undefined && <Alert variant="danger">{general}</Alert>}
        <p>Delete this card and its review history? This cannot be undone.</p>
        <p className="text-muted text-break mb-0" style={{ whiteSpace: 'pre-line' }}>
          {card.front}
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
            mutation.mutate(card.id, { onSuccess: onClose });
          }}
        >
          {mutation.isPending ? 'Deleting...' : 'Delete'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
