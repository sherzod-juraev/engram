import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { MAX_REASON_LENGTH } from './api';
import { describeBlockError } from './formErrors';
import type { AdminUser } from './types';
import { useBlockAccount } from './useBlockAccount';

/**
 * A dialog that blocks an account with a reason. After a failure it stays open and keeps the
 * text.
 */
export function BlockAccountModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const mutation = useBlockAccount();
  const messages = describeBlockError(mutation.error);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({ id: user.id, reason }, { onSuccess: onClose });
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="block-account-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="block-account-heading">
            Block account
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          <p className="text-break">
            {user.email} will be signed out everywhere and cannot sign in until it is unblocked.
          </p>
          <Form.Group controlId="block-reason">
            <Form.Label>Reason</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              required
              autoFocus
              maxLength={MAX_REASON_LENGTH}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
              }}
              isInvalid={messages.reason !== undefined}
              aria-describedby="block-reason-help"
            />
            <Form.Control.Feedback type="invalid">{messages.reason}</Form.Control.Feedback>
            <Form.Text id="block-reason-help" muted>
              The owner of the account reads this text at sign in.
            </Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={mutation.isPending}>
            {mutation.isPending ? 'Blocking...' : 'Block'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
