import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuth } from '../auth/AuthContext';
import type { UserRead } from '../auth/types';
import { changeEmail, type EmailChange } from './api';
import { formMessages } from './errors';
import type { ProfileModalProps } from './modalProps';
import { ProfileFormModal } from './ProfileFormModal';
import { TextField } from '../../shared/components/TextField';

export function EmailModal({ user, onClose, onSaved }: ProfileModalProps & { user: UserRead }) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [repeated, setRepeated] = useState('');
  const [password, setPassword] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const mutation = useMutation({
    mutationFn: (change: EmailChange) => changeEmail(change, token ?? undefined),
    onSuccess: (changed) => {
      queryClient.setQueryData(['currentUser'], changed);
      onSaved('Your email is changed.');
    },
  });
  const messages = formMessages(mutation.error, ['new_email', 'current_password']);

  function submit() {
    // There is no confirmation by email, so a typing mistake would lock the user out. The second
    // field stays in the browser.
    const differ = email.trim().toLowerCase() !== repeated.trim().toLowerCase();
    setMismatch(differ);
    if (differ) {
      mutation.reset();
      return;
    }
    mutation.mutate({ new_email: email, current_password: password }, { onSuccess: onClose });
  }

  return (
    <ProfileFormModal
      title="Email"
      submitLabel="Change email"
      isPending={mutation.isPending}
      error={messages.general}
      onSubmit={submit}
      onClose={onClose}
    >
      <p className="text-body-secondary small">You sign in with {user.email}.</p>
      <TextField
        id="new-email"
        label="New email"
        type="email"
        required
        value={email}
        error={messages.new_email}
        onChange={setEmail}
      />
      <TextField
        id="repeated-email"
        label="Repeat new email"
        type="email"
        required
        value={repeated}
        error={mismatch ? 'The two emails are not the same.' : undefined}
        onChange={setRepeated}
      />
      <TextField
        id="email-password"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        error={messages.current_password}
        onChange={setPassword}
      />
    </ProfileFormModal>
  );
}
