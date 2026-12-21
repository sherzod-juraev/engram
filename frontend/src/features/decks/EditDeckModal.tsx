import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { DeckFields } from './DeckFields';
import { describeDeckError } from './formErrors';
import type { DeckSummary } from './types';
import { useUpdateDeck } from './useUpdateDeck';

/**
 * A dialog that changes the title and the description of a deck.
 *
 * The fields start with the values of the deck. The page mounts this component only while the
 * dialog is open, so every opening starts from the current values and without an old message.
 * After a success the dialog closes itself with `onClose`. After a failure it stays open and
 * keeps the text, so the user can correct it.
 */
export function EditDeckModal({ deck, onClose }: { deck: DeckSummary; onClose: () => void }) {
  const [title, setTitle] = useState(deck.title);
  const [description, setDescription] = useState(deck.description);
  const mutation = useUpdateDeck();
  const messages = describeDeckError(mutation.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    mutation.mutate({ id: deck.id, changes: { title, description } }, { onSuccess: onClose });
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="edit-deck-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="edit-deck-heading">
            Edit deck
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          <DeckFields
            idPrefix="edit-deck"
            title={title}
            description={description}
            messages={messages}
            onTitleChange={setTitle}
            onDescriptionChange={setDescription}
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
