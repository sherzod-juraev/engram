import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';

import { register } from './api';
import { AuthForm } from './AuthForm';
import { describeError } from './formErrors';

export function RegisterPage() {
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: register,
    onSuccess: () => {
      // The answer holds no token, so the user logs in next. The state tells the login page to
      // show a message.
      void navigate('/login', { state: { registered: true } });
    },
  });

  return (
    <>
      <h1>Register</h1>
      <AuthForm
        mode="register"
        isPending={mutation.isPending}
        messages={describeError(mutation.error)}
        onSubmit={(email, password) => {
          mutation.mutate({ email, password });
        }}
      />
      <p className="mt-3">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </>
  );
}
