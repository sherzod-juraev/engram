import type { Ref } from 'react';
import { flushSync } from 'react-dom';
import { Form, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';

import { Markdown } from '../../shared/components/Markdown';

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
  /** Show the two sides as they will look, in place of the inputs. */
  isPreview: boolean;
  onPreviewChange: (isPreview: boolean) => void;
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
  isPreview,
  onPreviewChange,
  frontRef,
  autoFocus = false,
}: CardFieldsProps) {
  // The browser points at an empty field only when it can be seen, so the inputs come back at once.
  function showInputs() {
    flushSync(() => {
      onPreviewChange(false);
    });
  }

  return (
    <>
      <ToggleButtonGroup
        type="radio"
        name={`${idPrefix}-view`}
        size="sm"
        className="mb-3"
        value={isPreview ? 'preview' : 'write'}
        onChange={(view: string) => {
          onPreviewChange(view === 'preview');
        }}
      >
        <ToggleButton id={`${idPrefix}-write`} value="write" variant="outline-primary">
          Write
        </ToggleButton>
        <ToggleButton id={`${idPrefix}-preview`} value="preview" variant="outline-primary">
          Preview
        </ToggleButton>
      </ToggleButtonGroup>
      {isPreview &&
        [
          { label: 'Front', text: front },
          { label: 'Back', text: back },
        ].map(({ label, text }) => (
          <div key={label} className="mb-3 text-break">
            <div className="small text-body-secondary">{label}</div>
            {text.trim() === '' ? (
              <p className="text-body-secondary mb-0">Nothing to preview.</p>
            ) : (
              <Markdown text={text} />
            )}
          </div>
        ))}
      <Form.Group className="mb-3" controlId={`${idPrefix}-front`} hidden={isPreview}>
        <Form.Label>Front</Form.Label>
        <Form.Control
          ref={frontRef}
          as="textarea"
          rows={2}
          required
          onInvalid={showInputs}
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

      <Form.Group className="mb-3" controlId={`${idPrefix}-back`} hidden={isPreview}>
        <Form.Label>Back</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          required
          onInvalid={showInputs}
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
      <Form.Text className="d-block mb-2">
        Markdown works here: **bold**, *italic*, lists and # headings.
      </Form.Text>
    </>
  );
}
