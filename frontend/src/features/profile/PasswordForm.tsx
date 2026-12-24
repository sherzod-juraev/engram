import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Form } from 'react-bootstrap';

import { useAuth } from '../auth/AuthContext';
import { changePassword, type PasswordChange } from './api';
import { formMessages } from './errors';
import { ProfileForm } from './ProfileForm';
import { TextField } from '../../shared/components/TextField';

export function PasswordForm() {
  const { token, login } = useAuth();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [shown, setShown] = useState(false);
  const mutation = useMutation({
    mutationFn: (change: PasswordChange) => changePassword(change, token ?? undefined),
    // A read that is on its way has the old token. Its 401 would sign the user out.
    onMutate: () => queryClient.cancelQueries(),
    onSuccess: (answer) => {
      login(answer.access_token);
      setCurrent('');
      setPassword('');
      setRepeated('');
    },
  });
  const messages = formMessages(mutation.error, ['current_password', 'new_password']);
  const type = shown ? 'text' : 'password';

  function submit() {
    const differ = password !== repeated;
    setMismatch(differ);
    if (differ) {
      mutation.reset();
      return;
    }
    mutation.mutate({ current_password: current, new_password: password });
  }

  return (
    <ProfileForm
      title="Password"
      submitLabel="Change password"
      isPending={mutation.isPending}
      success={
        mutation.isSuccess
          ? 'Your password is changed. Your other devices are signed out.'
          : undefined
      }
      error={messages.general}
      onSubmit={submit}
    >
      <TextField
        id="current-password"
        label="Current password"
        type={type}
        autoComplete="current-password"
        required
        value={current}
        error={messages.current_password}
        onChange={setCurrent}
      />
      <TextField
        id="new-password"
        label="New password"
        type={type}
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        value={password}
        error={messages.new_password}
        onChange={setPassword}
      />
      <TextField
        id="repeated-password"
        label="Repeat new password"
        type={type}
        autoComplete="new-password"
        required
        value={repeated}
        error={mismatch ? 'The two passwords are not the same.' : undefined}
        onChange={setRepeated}
      />
      <Form.Check
        id="show-passwords"
        className="mb-3"
        label="Show passwords"
        checked={shown}
        onChange={(event) => {
          setShown(event.target.checked);
        }}
      />
    </ProfileForm>
  );
}
