import { useMutation } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router';

import { ApiError } from '../../shared/api/errors';
import { TermsConsent } from '../legal/TermsConsent';
import { useLegalDocuments } from '../legal/useLegalDocuments';
import { login, register } from './api';
import { AuthCard } from './AuthCard';
import { useAuth } from './AuthContext';
import { AuthForm } from './AuthForm';
import { describeError } from './formErrors';
import type { Registration, TokenRead } from './types';
import { useRegistrationOpen } from './useRegistrationOpen';

/**
 * Create the account and log in with it. The result is null when the account exists now but the
 * log in failed. That failure must not look like a failed registration, because a second try
 * would only answer that the email is already registered.
 */
async function registerAndLogIn(registration: Registration): Promise<TokenRead | null> {
  await register(registration);
  return login(registration).catch(() => null);
}

export function RegisterPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const legal = useLegalDocuments();
  const registrationOpen = useRegistrationOpen();
  const [acceptedVersion, setAcceptedVersion] = useState<string | null>(null);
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
    onError: (error) => {
      // The documents changed after the page loaded them. Loading them again empties the box.
      if (
        error instanceof ApiError &&
        error.fieldErrors.some(({ field }) => field === 'terms_version')
      ) {
        void legal.refetch();
      }
    },
  });

  if (!registrationOpen) {
    return (
      <AuthCard title="Sign up" icon={UserPlus}>
        <Alert variant="info">The registration is closed. New accounts cannot be created.</Alert>
        <p className="mb-0 text-center">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Sign up" icon={UserPlus}>
      <AuthForm
        mode="register"
        isPending={mutation.isPending}
        messages={describeError(mutation.error)}
        onSubmit={(email, password) => {
          // The box is required, so the browser does not send the form while it is empty. The
          // check gives TypeScript the same knowledge.
          if (acceptedVersion !== null) {
            mutation.mutate({ email, password, terms_version: acceptedVersion });
          }
        }}
      >
        <TermsConsent acceptedVersion={acceptedVersion} onChange={setAcceptedVersion} />
      </AuthForm>
      <p className="mt-3 mb-0 text-center">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthCard>
  );
}
