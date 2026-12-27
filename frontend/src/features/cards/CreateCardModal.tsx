import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { CardFields } from './CardFields';
import { describeCardError } from './formErrors';
import { useCreateCard } from './useCreateCard';

interface CreateCardModalProps {
  deckId: string;
  onClose: () => void;
  /** Called after every card that was created. */
  onCreated: () => void;
}

/**
 * The dialog that creates cards in one deck.
 *
 * Cards are often typed one after the other, so the dialog stays open after a success: it clears
 * the fields, puts the cursor back into the front field and says how many cards were added. After
 * a failure the text stays. While the request runs the fields are read-only, because the text that
 * is typed then would be lost when the fields are cleared.
 */
export function CreateCardModal({ deckId, onClose, onCreated }: CreateCardModalProps) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [added, setAdded] = useState(0);
  const [isPreview, setPreview] = useState(false);
  // A ref keeps a handle to the element of the page, here to move the cursor to it.
  const frontInput = useRef<HTMLTextAreaElement>(null);
  const mutation = useCreateCard(deckId);
  const messages = describeCardError(mutation.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    mutation.mutate(
      { front, back },
      {
        onSuccess: () => {
          setFront('');
          setBack('');
          setAdded((count) => count + 1);
          // A hidden field cannot take the cursor, so the inputs are shown first.
          flushSync(() => {
            setPreview(false);
          });
          frontInput.current?.focus();
          onCreated();
        },
      },
    );
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="create-card-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="create-card-heading">
            New card
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          <CardFields
            idPrefix="card"
            front={front}
            back={back}
            messages={messages}
            onFrontChange={setFront}
            onBackChange={setBack}
            readOnly={mutation.isPending}
            frontRef={frontInput}
            autoFocus
            isPreview={isPreview}
            onPreviewChange={setPreview}
          />
          <p className="text-success small mb-0" role="status">
            {added > 0 && `${String(added)} ${added === 1 ? 'card' : 'cards'} added.`}
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Done
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create card'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
