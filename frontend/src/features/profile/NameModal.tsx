import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuth } from '../auth/AuthContext';
import type { UserRead } from '../auth/types';
import { updateNames, type NameChange } from './api';
import { formMessages } from './errors';
import type { ProfileModalProps } from './modalProps';
import { ProfileFormModal } from './ProfileFormModal';
import { TextField } from '../../shared/components/TextField';

export function NameModal({ user, onClose, onSaved }: ProfileModalProps & { user: UserRead }) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState(user.first_name ?? '');
  const [lastName, setLastName] = useState(user.last_name ?? '');
  const mutation = useMutation({
    mutationFn: (changes: NameChange) => updateNames(changes, token ?? undefined),
    onSuccess: (changed) => {
      // The answer is the new user, so the header shows the name without a second request.
      queryClient.setQueryData(['currentUser'], changed);
      onSaved('Your name is saved.');
    },
  });
  const messages = formMessages(mutation.error, ['first_name', 'last_name']);

  return (
    <ProfileFormModal
      title="Name"
      submitLabel="Save name"
      isPending={mutation.isPending}
      error={messages.general}
      onSubmit={() => {
        mutation.mutate({ first_name: firstName, last_name: lastName }, { onSuccess: onClose });
      }}
      onClose={onClose}
    >
      <TextField
        id="first-name"
        label="First name"
        autoComplete="given-name"
        maxLength={100}
        value={firstName}
        error={messages.first_name}
        onChange={setFirstName}
      />
      <TextField
        id="last-name"
        label="Last name"
        autoComplete="family-name"
        maxLength={100}
        value={lastName}
        error={messages.last_name}
        onChange={setLastName}
      />
    </ProfileFormModal>
  );
}
