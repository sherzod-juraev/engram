import { Alert, Button, Modal } from 'react-bootstrap';

import type { AdminUser } from './types';
import { useUnblockAccount } from './useUnblockAccount';

/** A dialog that shows why an account is blocked and asks the admin to confirm the unblock. */
export function UnblockAccountModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const mutation = useUnblockAccount();

  return (
    <Modal show onHide={onClose} aria-labelledby="unblock-account-heading">
      <Modal.Header closeButton>
        <Modal.Title as="h2" className="h5" id="unblock-account-heading">
          Unblock account
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {mutation.error !== null && <Alert variant="danger">{mutation.error.message}</Alert>}
        <p className="text-break">Let {user.email} sign in again?</p>
        {user.blocked_at !== null && (
          <p className="text-body-secondary small mb-1">
            Blocked on {new Date(user.blocked_at).toLocaleDateString()} for this reason:
          </p>
        )}
        <p className="text-break mb-0">{user.block_reason}</p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={mutation.isPending}
          onClick={() => {
            mutation.mutate(user.id, { onSuccess: onClose });
          }}
        >
          {mutation.isPending ? 'Unblocking...' : 'Unblock'}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
