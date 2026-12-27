import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { CardFields } from './CardFields';
import { describeCardError } from './formErrors';
import type { Card } from './types';
import { useUpdateCard } from './useUpdateCard';

/**
 * A dialog that changes the front and the back of a card.
 *
 * The fields start with the text of the card. The page mounts this component only while the dialog
 * is open, so every opening starts from the current text and without an old message. After a
 * success the dialog closes itself with `onClose`. After a failure it stays open and keeps the
 * text. The review schedule of the card does not change.
 */
export function EditCardModal({ card, onClose }: { card: Card; onClose: () => void }) {
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [isPreview, setPreview] = useState(false);
  const mutation = useUpdateCard(card.deck_id);
  const messages = describeCardError(mutation.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    mutation.mutate({ id: card.id, changes: { front, back } }, { onSuccess: onClose });
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="edit-card-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="edit-card-heading">
            Edit card
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          <CardFields
            idPrefix="edit-card"
            front={front}
            back={back}
            messages={messages}
            onFrontChange={setFront}
            onBackChange={setBack}
            readOnly={mutation.isPending}
            isPreview={isPreview}
            onPreviewChange={setPreview}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
