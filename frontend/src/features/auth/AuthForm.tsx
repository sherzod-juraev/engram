import { useState, type FormEvent } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';

import type { FormMessages } from './formErrors';

interface AuthFormProps {
  /** The register form asks for a longer password and tells the browser to suggest a new one. */
  mode: 'register' | 'login';
  /** True while the request runs. The button is disabled, so one click sends one request. */
  isPending: boolean;
  messages: FormMessages;
  onSubmit: (email: string, password: string) => void;
}

/**
 * The form of the register page and of the login page.
 *
 * Both inputs are controlled: the text that the user sees comes from state, and every key press
 * changes the state. The page that uses the form sends the request.
 */
export function AuthForm({ mode, isPending, messages, onSubmit }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isRegister = mode === 'register';

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Without this the browser would send the form itself and load the page again.
    event.preventDefault();
    onSubmit(email, password);
  }

  return (
    <Form onSubmit={handleSubmit}>
      {messages.general !== undefined && <Alert variant="danger">{messages.general}</Alert>}

      <Form.Group className="mb-3" controlId="email">
        <Form.Label>Email</Form.Label>
        <Form.Control
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
          isInvalid={messages.email !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.email}</Form.Control.Feedback>
      </Form.Group>

      <Form.Group className="mb-3" controlId="password">
        <Form.Label>Password</Form.Label>
        <Form.Control
          type="password"
          required
          minLength={isRegister ? 8 : undefined}
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
          isInvalid={messages.password !== undefined}
        />
        <Form.Control.Feedback type="invalid">{messages.password}</Form.Control.Feedback>
      </Form.Group>

      <Button type="submit" disabled={isPending}>
        {isPending ? 'Please wait...' : isRegister ? 'Register' : 'Log in'}
      </Button>
    </Form>
  );
}
