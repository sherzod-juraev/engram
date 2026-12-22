import { useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';

import { describeCardError } from './formErrors';
import { useCreateCard } from './useCreateCard';

/**
 * The form that creates a card in one deck.
 *
 * Cards are often typed one after the other, so after a success the form clears itself and puts
 * the cursor back into the front field. After a failure the text stays. While the request runs
 * the fields are read-only, because the text that is typed then would be lost when the form
 * clears itself.
 */
export function CardForm({ deckId, onCreated }: { deckId: string; onCreated: () => void }) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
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
          frontInput.current?.focus();
          onCreated();
        },
      },
    );
  }

  return (
    <Form onSubmit={handleSubmit} className="mb-4">
      <h2 className="h5">New card</h2>
      {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}

      <Form.Group className="mb-3" controlId="card-front">
        <Form.Label>Front</Form.Label>
        <Form.Control
          ref={frontInput}
          as="textarea"
          rows={2}
          required
          maxLength={2000}
          readOnly={mutation.isPending}
          value={front}
          onChange={(event) => {
            setFront(event.target.value);
          }}
          isInvalid={messages.front !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.front}</Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3" controlId="card-back">
        <Form.Label>Back</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          required
          maxLength={2000}
          readOnly={mutation.isPending}
          value={back}
          onChange={(event) => {
            setBack(event.target.value);
          }}
          isInvalid={messages.back !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.back}</Form.Control.Feedback>
      </Form.Group>

      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating...' : 'Create card'}
      </Button>
    </Form>
  );
}
