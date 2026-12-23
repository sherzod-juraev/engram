import type { FormEvent, ReactNode } from 'react';
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap';

interface ProfileFormProps {
  /** The heading of the card. It names the form too. */
  title: string;
  submitLabel: string;
  isPending: boolean;
  /** Shown after a change that worked. */
  success?: string;
  error?: string;
  onSubmit: () => void;
  children: ReactNode;
}

/** A card with one form of the profile: a heading, the fields, the messages and one button. */
export function ProfileForm({
  title,
  submitLabel,
  isPending,
  success,
  error,
  onSubmit,
  children,
}: ProfileFormProps) {
  const titleId = `profile-${title.toLowerCase()}`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Card className="mb-3">
      <Card.Body>
        <h2 className="h5 mb-3" id={titleId}>
          {title}
        </h2>
        <Form onSubmit={handleSubmit} aria-labelledby={titleId}>
          {success !== undefined && <Alert variant="success">{success}</Alert>}
          {error !== undefined && <Alert variant="danger">{error}</Alert>}
          {children}
          <Button
            type="submit"
            disabled={isPending}
            className="d-inline-flex align-items-center gap-2"
          >
            {isPending && <Spinner animation="border" size="sm" aria-hidden="true" />}
            {submitLabel}
          </Button>
        </Form>
      </Card.Body>
    </Card>
  );
}
