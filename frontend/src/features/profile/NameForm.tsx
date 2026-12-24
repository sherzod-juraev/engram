import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useAuth } from '../auth/AuthContext';
import type { UserRead } from '../auth/types';
import { updateNames, type NameChange } from './api';
import { formMessages } from './errors';
import { ProfileForm } from './ProfileForm';
import { TextField } from '../../shared/components/TextField';

export function NameForm({ user }: { user: UserRead }) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState(user.first_name ?? '');
  const [lastName, setLastName] = useState(user.last_name ?? '');
  const mutation = useMutation({
    mutationFn: (changes: NameChange) => updateNames(changes, token ?? undefined),
    onSuccess: (changed) => {
      // The answer is the new user, so the header shows the name without a second request.
      queryClient.setQueryData(['currentUser'], changed);
      // The server removes the spaces around a name.
      setFirstName(changed.first_name ?? '');
      setLastName(changed.last_name ?? '');
    },
  });
  const messages = formMessages(mutation.error, ['first_name', 'last_name']);

  return (
    <ProfileForm
      title="Name"
      submitLabel="Save name"
      isPending={mutation.isPending}
      success={mutation.isSuccess ? 'Your name is saved.' : undefined}
      error={messages.general}
      onSubmit={() => {
        mutation.mutate({ first_name: firstName, last_name: lastName });
      }}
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
    </ProfileForm>
  );
}
