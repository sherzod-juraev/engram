import { useState, type ReactNode } from 'react';
import { Alert, Button, Card } from 'react-bootstrap';

import { useCurrentUser } from '../auth/useCurrentUser';
import { EmailModal } from './EmailModal';
import { NameModal } from './NameModal';
import { PasswordModal } from './PasswordModal';

type Dialog = 'name' | 'email' | 'password';

/** One value of the account with the button that changes it. */
function Value({ label, value, action }: { label: string; value: ReactNode; action?: ReactNode }) {
  return (
    <div className="d-flex align-items-center justify-content-between gap-3">
      <div className="text-break">
        <div className="small text-body-secondary">{label}</div>
        <div>{value}</div>
      </div>
      {action}
    </div>
  );
}

/**
 * The sections Profile and Account of the settings page. They show the values, and a button opens
 * the dialog that changes one of them. A dialog is mounted only while it is open, so it starts
 * from the current values every time.
 */
export function ProfileSections() {
  const { data: user } = useCurrentUser();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // RequireAuth shows this page only after the user is loaded, so this never stays empty.
  if (user === undefined) {
    return null;
  }

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ');

  function open(next: Dialog) {
    setSaved(null);
    setDialog(next);
  }

  function close() {
    setDialog(null);
  }

  function changeButton(next: Dialog, text: string, name: string) {
    return (
      <Button
        variant="outline-secondary"
        size="sm"
        aria-label={name}
        onClick={() => {
          open(next);
        }}
      >
        {text}
      </Button>
    );
  }

  return (
    <>
      {saved !== null && <Alert variant="success">{saved}</Alert>}
      <section className="mb-4" aria-labelledby="settings-profile">
        <h2 className="h5" id="settings-profile">
          Profile
        </h2>
        <Card>
          <Card.Body className="d-flex flex-column gap-3">
            <Value
              label="Name"
              value={
                fullName === '' ? <span className="text-body-secondary">Not set</span> : fullName
              }
              action={changeButton('name', 'Edit', 'Edit name')}
            />
          </Card.Body>
        </Card>
      </section>
      <section className="mb-4" aria-labelledby="settings-account">
        <h2 className="h5" id="settings-account">
          Account
        </h2>
        <Card>
          <Card.Body className="d-flex flex-column gap-3">
            <Value
              label="Email"
              value={user.email}
              action={changeButton('email', 'Change', 'Change email')}
            />
            <Value
              label="Password"
              value={<span aria-label="Hidden">••••••••</span>}
              action={changeButton('password', 'Change', 'Change password')}
            />
          </Card.Body>
        </Card>
      </section>
      {dialog === 'name' && <NameModal user={user} onClose={close} onSaved={setSaved} />}
      {dialog === 'email' && <EmailModal user={user} onClose={close} onSaved={setSaved} />}
      {dialog === 'password' && <PasswordModal onClose={close} onSaved={setSaved} />}
    </>
  );
}
