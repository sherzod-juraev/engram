import { useState, type FormEvent } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';

import { describeDeckError } from './formErrors';
import { useCreateDeck } from './useCreateDeck';

/**
 * The form that creates a deck.
 *
 * Both inputs are controlled: the text that the user sees comes from state, and every key press
 * changes the state. After a success the form clears itself and tells its page with `onCreated`.
 * After a failure the text stays, so the user can correct it and send it again.
 */
export function DeckForm({ onCreated }: { onCreated: () => void }) {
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
          setTitle('');
          setDescription('');
          onCreated();
        },
      },
    );
  }

  return (
    <Form onSubmit={handleSubmit} className="mb-4">
      <h2 className="h5">New deck</h2>
      {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}

      <Form.Group className="mb-3" controlId="deck-title">
        <Form.Label>Title</Form.Label>
        <Form.Control
          required
          maxLength={100}
          autoComplete="off"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
          isInvalid={messages.title !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.title}</Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3" controlId="deck-description">
        <Form.Label>Description (optional)</Form.Label>
        <Form.Control
          as="textarea"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
          isInvalid={messages.description !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.description}</Form.Control.Feedback>
      </Form.Group>

      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating...' : 'Create deck'}
      </Button>
    </Form>
  );
}
