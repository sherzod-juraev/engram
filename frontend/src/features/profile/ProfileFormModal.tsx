import type { FormEvent, ReactNode } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';

interface ProfileFormModalProps {
  /** The heading of the dialog. It names the form too. */
  title: string;
  submitLabel: string;
  isPending: boolean;
  error?: string;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** A dialog with one form of the account: a heading, the fields, a message and the buttons. */
export function ProfileFormModal({
  title,
  submitLabel,
  isPending,
  error,
  onSubmit,
  onClose,
  children,
}: ProfileFormModalProps) {
  const titleId = 'profile-form-heading';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    onSubmit();
  }

  return (
    <Modal show onHide={onClose} aria-labelledby={titleId}>
      <Form onSubmit={handleSubmit} aria-labelledby={titleId}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id={titleId}>
            {title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error !== undefined && <Alert variant="danger">{error}</Alert>}
          {children}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isPending}
            className="d-inline-flex align-items-center gap-2"
          >
            {isPending && <Spinner animation="border" size="sm" aria-hidden="true" />}
            {submitLabel}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
