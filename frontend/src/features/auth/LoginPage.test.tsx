import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from './AuthProvider';
import { LoginPage } from './LoginPage';
import { readToken } from './tokenStorage';

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/decks', element: <h1>Decks stub</h1> },
];

describe('LoginPage', () => {
  const fetchMock = mockApi();

  async function fillAndSubmit(email: string, password: string) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
  }

  it('sends a form, saves the token and opens the decks', async () => {
    respondByPath(fetchMock, {
      '/auth/login': [200, { access_token: 'tok', token_type: 'bearer' }],
    });
    const { router } = renderWithProviders(routes, '/login', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('heading', { name: 'Decks stub' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks');
    expect(readToken()).toBe('tok');
    const [, init] =
      fetchMock.mock.calls.find(([url]) => url === 'http://api.test/auth/login') ?? [];
    expect(init?.body).toBe('username=a%40b.com&password=secret123');
  });

  it('shows the answer 401 in an alert and saves no token', async () => {
    respondByPath(fetchMock, {
      '/auth/login': [401, { detail: 'The email or the password is wrong' }],
    });
    renderWithProviders(routes, '/login', AuthProvider);

    await fillAndSubmit('a@b.com', 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or the password is wrong',
    );
    expect(readToken()).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('shows why an account is blocked and saves no token', async () => {
    respondByPath(fetchMock, {
      '/auth/login': [403, { detail: 'The account is blocked. Reason: Spam' }],
    });
    renderWithProviders(routes, '/login', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The account is blocked. Reason: Spam',
    );
    expect(readToken()).toBeNull();
  });

  it('shows a 422 answer about the field username under the email field', async () => {
    respondByPath(fetchMock, {
      '/auth/login': [
        422,
        { detail: [{ type: 'missing', loc: ['body', 'username'], msg: 'Field required' }] },
      ],
    });
    renderWithProviders(routes, '/login', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByText('Field required')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveClass('is-invalid');
  });

  it('shows no message about an account when the user did not come from the register page', () => {
    renderWithProviders(routes, '/login', AuthProvider);

    expect(
      screen.queryByText('Your account is created. Sign in to continue.'),
    ).not.toBeInTheDocument();
  });
});
