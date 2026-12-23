import type { ComponentProps } from 'react';
import { Form } from 'react-bootstrap';

type TextFieldProps = Omit<ComponentProps<'input'>, 'size' | 'onChange' | 'value'> & {
  id: string;
  label: string;
  value: string;
  /** The message of a wrong value. */
  error?: string;
  onChange: (value: string) => void;
};

/** A labelled input with its message. */
export function TextField({ id, label, error, onChange, ...input }: TextFieldProps) {
  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label>{label}</Form.Label>
      <Form.Control
        {...input}
        isInvalid={error !== undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
    </Form.Group>
  );
}
