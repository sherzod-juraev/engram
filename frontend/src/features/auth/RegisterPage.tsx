import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { login, register } from './api';
import { AuthCard } from './AuthCard';
import { useAuth } from './AuthContext';
import { AuthForm } from './AuthForm';
import { describeError } from './formErrors';
import type { Credentials, TokenRead } from './types';

/**
 * Create the account and log in with it. The result is null when the account exists now but the
 * log in failed. That failure must not look like a failed registration, because a second try
 * would only answer that the email is already registered.
 */
async function registerAndLogIn(credentials: Credentials): Promise<TokenRead | null> {
  await register(credentials);
  return login(credentials).catch(() => null);
}

export function RegisterPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const mutation = useMutation({
    mutationFn: registerAndLogIn,
    onSuccess: (token) => {
      if (token === null) {
        // The state tells the login page to say that the account is created.
        void navigate('/login', { state: { registered: true } });
        return;
      }
      auth.login(token.access_token);
      void navigate('/decks');
    },
  });

  return (
    <AuthCard title="Register" icon={UserPlus}>
      <AuthForm
        mode="register"
        isPending={mutation.isPending}
        messages={describeError(mutation.error)}
        onSubmit={(email, password) => {
          mutation.mutate({ email, password });
        }}
      />
      <p className="mt-3 mb-0 text-center">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthCard>
  );
}
