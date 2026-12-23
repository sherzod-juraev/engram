import { Eye, EyeOff, Lock, LogIn, Mail, UserPlus } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Form, InputGroup, Spinner } from 'react-bootstrap';

import type { FormMessages } from './formErrors';

interface AuthFormProps {
  /** The register form asks for a longer password and tells the browser to suggest a new one. */
  mode: 'register' | 'login';
  /** True while the request runs. The button is disabled, so one click sends one request. */
  isPending: boolean;
  messages: FormMessages;
  onSubmit: (email: string, password: string) => void;
  /** Further fields of one of the pages, shown above the button. */
  children?: ReactNode;
}

/**
 * The form of the register page and of the login page.
 *
 * Both inputs are controlled: the text that the user sees comes from state, and every key press
 * changes the state. The page that uses the form sends the request.
 */
export function AuthForm({ mode, isPending, messages, onSubmit, children }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const isRegister = mode === 'register';
  const SubmitIcon = isRegister ? UserPlus : LogIn;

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
        <InputGroup hasValidation>
          <InputGroup.Text>
            <Mail size={16} aria-hidden="true" />
          </InputGroup.Text>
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
        </InputGroup>
      </Form.Group>

      <Form.Group className="mb-4" controlId="password">
        <Form.Label>Password</Form.Label>
        <InputGroup hasValidation>
          <InputGroup.Text>
            <Lock size={16} aria-hidden="true" />
          </InputGroup.Text>
          <Form.Control
            type={showPassword ? 'text' : 'password'}
            required
            minLength={isRegister ? 8 : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            aria-describedby={isRegister ? 'password-hint' : undefined}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
            isInvalid={messages.password !== undefined}
          />
          {/* The name stays the same and aria-pressed tells whether the password is shown. */}
          <Button
            variant="outline-secondary"
            aria-label="Show password"
            aria-pressed={showPassword}
            onClick={() => {
              setShowPassword((shown) => !shown);
            }}
          >
            {showPassword ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </Button>
          <Form.Control.Feedback type="invalid">{messages.password}</Form.Control.Feedback>
        </InputGroup>
        {isRegister && <Form.Text id="password-hint">At least 8 characters.</Form.Text>}
      </Form.Group>

      {children}

      <Button
        type="submit"
        disabled={isPending}
        className="w-100 d-inline-flex justify-content-center align-items-center gap-2"
      >
        {isPending ? (
          <>
            <Spinner animation="border" size="sm" aria-hidden="true" />
            Please wait...
          </>
        ) : (
          <>
            <SubmitIcon size={18} aria-hidden="true" />
            {isRegister ? 'Register' : 'Log in'}
          </>
        )}
      </Button>
    </Form>
  );
}
