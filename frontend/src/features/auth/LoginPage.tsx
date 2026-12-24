import { useMutation } from '@tanstack/react-query';
import { LogIn } from 'lucide-react';
import { Alert } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router';

import { login } from './api';
import { AuthCard } from './AuthCard';
import { useAuth } from './AuthContext';
import { AuthForm } from './AuthForm';
import { describeError } from './formErrors';
import { useRegistrationOpen } from './useRegistrationOpen';

/** The state that the register page gives to this page. React Router types it as any. */
function cameFromRegistration(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'registered' in state &&
    state.registered === true
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const registrationOpen = useRegistrationOpen();
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (token) => {
      auth.login(token.access_token);
      void navigate('/decks');
    },
  });

  return (
    <AuthCard title="Sign in" icon={LogIn}>
      {cameFromRegistration(location.state) && (
        <Alert variant="success">Your account is created. Sign in to continue.</Alert>
      )}
      <AuthForm
        mode="login"
        isPending={mutation.isPending}
        messages={describeError(mutation.error)}
        onSubmit={(email, password) => {
          mutation.mutate({ email, password });
        }}
      />
      {registrationOpen && (
        <p className="mt-3 mb-0 text-center">
          No account yet? <Link to="/register">Sign up</Link>
        </p>
      )}
    </AuthCard>
  );
}
