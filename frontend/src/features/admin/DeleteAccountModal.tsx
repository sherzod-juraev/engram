import { Alert, Button, Modal } from 'react-bootstrap';

import type { AdminUser } from './types';
import { useDeleteAccount } from './useDeleteAccount';

/**
 * A dialog that asks the admin to confirm a delete. Nothing is sent until the admin presses
 * Delete. After a failure it stays open with the message.
 */
export function DeleteAccountModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const mutation = useDeleteAccount();

  return (
    <Modal show onHide={onClose} aria-labelledby="delete-account-heading">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="h5" id="delete-account-heading">
          Delete account
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {mutation.error !== null && <Alert variant="danger">{mutation.error.message}</Alert>}
        <p className="text-break">
          Delete the account {user.email}? Its decks, cards and reviews will be deleted too. This
          cannot be undone.
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          disabled={mutation.isPending}
          onClick={() => {
            mutation.mutate(user.id, { onSuccess: onClose });
          }}
        >
          {mutation.isPending ? 'Deleting...' : 'Delete'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
