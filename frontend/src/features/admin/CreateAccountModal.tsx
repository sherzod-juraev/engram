import { useState, type FormEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';

import { TextField } from '../../shared/components/TextField';

import { describeAccountError } from './formErrors';
import type { AccountCreate } from './types';
import { useCreateAccount } from './useCreateAccount';

interface CreateAccountModalProps {
  onClose: () => void;
  /** Called after a success, before the dialog closes. */
  onCreated: () => void;
}

const EMPTY: AccountCreate = { email: '', password: '', first_name: '', last_name: '' };

/**
 * The dialog that creates an account for another person. After a failure it stays open and keeps
 * the text.
 */
export function CreateAccountModal({ onClose, onCreated }: CreateAccountModalProps) {
  const [account, setAccount] = useState<AccountCreate>(EMPTY);
  const mutation = useCreateAccount();
  const messages = describeAccountError(mutation.error);

  function change(field: keyof AccountCreate) {
    return (value: string) => {
      setAccount((current) => ({ ...current, [field]: value }));
    };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate(account, {
      onSuccess: () => {
        onCreated();
        onClose();
      },
    });
  }

  return (
    <Modal show onHide={onClose} aria-labelledby="create-account-heading">
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h5" id="create-account-heading">
            New account
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}
          {/* autoComplete stops the browser from filling in the data of the admin. */}
          <TextField
            id="account-email"
            label="Email"
            type="email"
            autoComplete="off"
            required
            autoFocus
            value={account.email}
            error={messages.email}
            onChange={change('email')}
          />
          <TextField
            id="account-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={account.password}
            error={messages.password}
            onChange={change('password')}
          />
          <TextField
            id="account-first-name"
            label="First name (optional)"
            autoComplete="off"
            maxLength={100}
            value={account.first_name}
            error={messages.first_name}
            onChange={change('first_name')}
          />
          <TextField
            id="account-last-name"
            label="Last name (optional)"
            autoComplete="off"
            maxLength={100}
            value={account.last_name}
            error={messages.last_name}
            onChange={change('last_name')}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create account'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
