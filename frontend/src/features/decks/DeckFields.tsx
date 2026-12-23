import { Form } from 'react-bootstrap';

import type { DeckFormMessages } from './formErrors';

interface DeckFieldsProps {
  /** Starts the ids of the inputs, so two forms on one page never share an id. */
  idPrefix: string;
  title: string;
  description: string;
  /** The message of each field. A field with a message is marked as invalid. */
  messages: DeckFormMessages;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  /** Puts the cursor into the first field when the fields appear. */
  autoFocus?: boolean;
}

/**
 * The two inputs of a deck: the title and the description.
 *
 * Both inputs are controlled: the text that the user sees comes from the state of the form that
 * owns them. The form that creates a deck and the form that edits it show the same fields, so
 * the fields live here once.
 */
export function DeckFields({
  idPrefix,
  title,
  description,
  messages,
  onTitleChange,
  onDescriptionChange,
  autoFocus = false,
}: DeckFieldsProps) {
  return (
    <>
      <Form.Group className="mb-3" controlId={`${idPrefix}-title`}>
        <Form.Label>Title</Form.Label>
        <Form.Control
          required
          autoFocus={autoFocus}
          maxLength={100}
          autoComplete="off"
          value={title}
          onChange={(event) => {
            onTitleChange(event.target.value);
          }}
          isInvalid={messages.title !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.title}</Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3" controlId={`${idPrefix}-description`}>
        <Form.Label>Description (optional)</Form.Label>
        <Form.Control
          as="textarea"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(event) => {
            onDescriptionChange(event.target.value);
          }}
          isInvalid={messages.description !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.description}</Form.Control.Feedback>
      </Form.Group>
    </>
  );
}
