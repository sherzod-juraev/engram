import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { jsonResponse, mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from './AuthProvider';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { readToken } from './tokenStorage';

const routes = [
  { path: '/register', element: <RegisterPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/decks', element: <h1>Decks stub</h1> },
];

describe('RegisterPage', () => {
  const fetchMock = mockApi();

  async function fillAndSubmit(email: string, password: string) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Register' }));
  }

  it('shows the fields and the button', () => {
    renderWithProviders(routes, '/register', AuthProvider);

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register' })).toBeEnabled();
  });

  it('creates the account, logs in with it and opens the decks', async () => {
    respondByPath(fetchMock, {
      '/auth/register': [201, { id: '1', email: 'a@b.com' }],
      '/auth/login': [200, { access_token: 'tok', token_type: 'bearer' }],
    });
    const { router } = renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('heading', { name: 'Decks stub' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks');
    expect(readToken()).toBe('tok');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/auth/register');
    expect(init?.body).toBe('{"email":"a@b.com","password":"secret123"}');
  });

  it('shows the login page with a message when the log in fails after registration', async () => {
    respondByPath(fetchMock, {
      '/auth/register': [201, { id: '1', email: 'a@b.com' }],
      '/auth/login': [500, {}],
    });
    const { router } = renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(
      await screen.findByText('Your account is created. Log in to continue.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(readToken()).toBeNull();
  });

  it('states the minimum length of the password before the form is sent', () => {
    renderWithProviders(routes, '/register', AuthProvider);

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('disables the button while the request runs', async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('button', { name: 'Please wait...' })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a 409 answer under the email field', async () => {
    fetchMock.mockResolvedValue(jsonResponse(409, { detail: 'The email is already registered' }));
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByText('The email is already registered')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Password')).not.toHaveClass('is-invalid');
  });

  it('shows a 422 answer under the password field', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        detail: [
          { type: 'string_too_long', loc: ['body', 'password'], msg: 'Password is too long' },
        ],
      }),
    );
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByText('Password is too long')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Email')).not.toHaveClass('is-invalid');
  });

  it('shows an alert when the server cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByRole('button', { name: 'Register' })).toBeEnabled();
  });
});
