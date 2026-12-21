import { useState, type FormEvent } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';

import { DeckFields } from './DeckFields';
import { describeDeckError } from './formErrors';
import { useCreateDeck } from './useCreateDeck';

/**
 * The form that creates a deck.
 *
 * The inputs are controlled: the text that the user sees comes from state, and every key press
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

      <DeckFields
        idPrefix="deck"
        title={title}
        description={description}
        messages={messages}
        onTitleChange={setTitle}
        onDescriptionChange={setDescription}
      />

      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating...' : 'Create deck'}
      </Button>
    </Form>
  );
}
