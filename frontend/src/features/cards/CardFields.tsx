import type { Ref } from 'react';
import { Form } from 'react-bootstrap';

import type { CardFormMessages } from './formErrors';

interface CardFieldsProps {
  /** Starts the ids of the inputs, so two forms on one page never share an id. */
  idPrefix: string;
  front: string;
  back: string;
  /** The message of each field. A field with a message is marked as invalid. */
  messages: CardFormMessages;
  onFrontChange: (value: string) => void;
  onBackChange: (value: string) => void;
  readOnly?: boolean;
  /** A handle to the front field, for a form that moves the cursor to it. */
  frontRef?: Ref<HTMLTextAreaElement>;
  /** Puts the cursor into the first field when the fields appear. */
  autoFocus?: boolean;
}

/**
 * The two inputs of a card: the front and the back.
 *
 * Both inputs are controlled: the text that the user sees comes from the state of the form that
 * owns them. The form that creates a card and the dialog that edits one show the same fields.
 */
export function CardFields({
  idPrefix,
  front,
  back,
  messages,
  onFrontChange,
  onBackChange,
  readOnly = false,
  frontRef,
  autoFocus = false,
}: CardFieldsProps) {
  return (
    <>
      <Form.Group className="mb-3" controlId={`${idPrefix}-front`}>
        <Form.Label>Front</Form.Label>
        <Form.Control
          ref={frontRef}
          as="textarea"
          rows={2}
          required
          autoFocus={autoFocus}
          maxLength={2000}
          readOnly={readOnly}
          value={front}
          onChange={(event) => {
            onFrontChange(event.target.value);
          }}
          isInvalid={messages.front !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.front}</Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3" controlId={`${idPrefix}-back`}>
        <Form.Label>Back</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          required
          maxLength={2000}
          readOnly={readOnly}
          value={back}
          onChange={(event) => {
            onBackChange(event.target.value);
          }}
          isInvalid={messages.back !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.back}</Form.Control.Feedback>
      </Form.Group>
    </>
  );
}
