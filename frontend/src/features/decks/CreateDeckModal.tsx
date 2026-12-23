import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { DeckFields } from './DeckFields';
import { describeDeckError } from './formErrors';
import { useCreateDeck } from './useCreateDeck';

interface CreateDeckModalProps {
  onClose: () => void;
  /** Called after a success, before the dialog closes. */
  onCreated: () => void;
}

/**
 * The dialog that creates a deck.
 *
 * After a success it tells its page with `onCreated` and closes. After a failure it stays open and
 * keeps the text, so the user can correct it and send it again.
 */
export function CreateDeckModal({ onClose, onCreated }: CreateDeckModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const mutation = useCreateDeck();
  const messages = describeDeckError(mutation.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    mutation.mutate(
      { title, description },
      {
        onSuccess: () => {
          onCreated();
          onClose();
        },
      },
    );
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="create-deck-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="create-deck-heading">
            New deck
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          <DeckFields
            idPrefix="deck"
            title={title}
            description={description}
            messages={messages}
            onTitleChange={setTitle}
            onDescriptionChange={setDescription}
            autoFocus
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create deck'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
