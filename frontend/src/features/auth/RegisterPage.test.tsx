import { screen, waitFor, within } from '@testing-library/react';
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

function documents(version: string) {
  const document = (title: string) => ({
    title,
    sections: [{ heading: `${title} heading`, paragraphs: [`${title} text.`] }],
  });
  return { version, terms: document('Terms of Service'), privacy: document('Privacy Policy') };
}

describe('RegisterPage', () => {
  const fetchMock = mockApi();
  const box = () => screen.getByRole('checkbox', { name: /I accept/ });

  /** Answer GET /legal with the documents, and the other paths as given. */
  function answer(others: Parameters<typeof respondByPath>[1] = {}) {
    respondByPath(fetchMock, { '/legal': [200, documents('2026-01-01')], ...others });
  }

  async function fillAndSubmit(email: string, password: string) {
    const user = userEvent.setup();
    await waitFor(() => {
      expect(box()).toBeEnabled();
    });
    await user.click(box());
    await user.type(screen.getByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), password);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
  }

  it('shows the fields and the button', () => {
    answer();
    renderWithProviders(routes, '/register', AuthProvider);

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
  });

  it('creates the account, logs in with it and opens the decks', async () => {
    answer({
      '/auth/register': [201, { id: '1', email: 'a@b.com' }],
      '/auth/login': [200, { access_token: 'tok', token_type: 'bearer' }],
    });
    const { router } = renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('heading', { name: 'Decks stub' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks');
    expect(readToken()).toBe('tok');
    const [, init] =
      fetchMock.mock.calls.find(([url]) => url === 'http://api.test/auth/register') ?? [];
    expect(init?.body).toBe(
      '{"email":"a@b.com","password":"secret123","terms_version":"2026-01-01"}',
    );
  });

  it('shows the login page with a message when the log in fails after registration', async () => {
    answer({
      '/auth/register': [201, { id: '1', email: 'a@b.com' }],
      '/auth/login': [500, {}],
    });
    const { router } = renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(
      await screen.findByText('Your account is created. Sign in to continue.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(readToken()).toBeNull();
  });

  it('states the minimum length of the password before the form is sent', () => {
    answer();
    renderWithProviders(routes, '/register', AuthProvider);

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('sends nothing while the terms are not accepted', async () => {
    answer();
    renderWithProviders(routes, '/register', AuthProvider);
    const user = userEvent.setup();
    await waitFor(() => {
      expect(box()).toBeEnabled();
    });
    expect(box()).not.toBeChecked();

    await user.type(screen.getByLabelText('Email'), 'a@b.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    const addresses = fetchMock.mock.calls.map(([url]) => url);
    expect(addresses).not.toContain('http://api.test/auth/register');
  });

  it('shows a document over the page and keeps the typed email', async () => {
    answer();
    const { router } = renderWithProviders(routes, '/register', AuthProvider);
    const user = userEvent.setup();
    await waitFor(() => {
      expect(box()).toBeEnabled();
    });
    await user.type(screen.getByLabelText('Email'), 'a@b.com');

    await user.click(screen.getByRole('link', { name: 'Privacy Policy' }));

    const dialog = await screen.findByRole('dialog', { name: 'Privacy Policy' });
    expect(within(dialog).getByText('Privacy Policy text.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/register');

    await user.click(within(dialog).getByText('Close', { selector: '.btn-secondary' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.com');
    expect(box()).not.toBeChecked();
  });

  it('empties the box and loads the documents again when the terms are outdated', async () => {
    let version = '2026-01-01';
    answer({
      '/legal': () => [200, documents(version)],
      '/auth/register': () => {
        version = '2026-02-02';
        return [
          422,
          { detail: [{ loc: ['body', 'terms_version'], msg: 'The terms have changed.' }] },
        ];
      },
    });
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('alert')).toHaveTextContent('The terms have changed.');
    await waitFor(() => {
      expect(box()).not.toBeChecked();
    });
  });

  it('says that an account cannot be created when the terms do not load', async () => {
    answer({ '/legal': [400, {}] });

    renderWithProviders(routes, '/register', AuthProvider);

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the terms');
  });

  it('disables the button while the request runs', async () => {
    // The documents arrive, and the registration never answers.
    fetchMock.mockImplementation((url) =>
      url === 'http://api.test/legal'
        ? Promise.resolve(jsonResponse(200, documents('2026-01-01')))
        : new Promise(() => undefined),
    );
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('button', { name: 'Please wait...' })).toBeDisabled();
    const addresses = fetchMock.mock.calls.map(([url]) => url);
    expect(addresses.filter((url) => url === 'http://api.test/auth/register')).toHaveLength(1);
  });

  it('shows a 409 answer under the email field', async () => {
    answer({ '/auth/register': [409, { detail: 'The email is already registered' }] });
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByText('The email is already registered')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Password')).not.toHaveClass('is-invalid');
  });

  it('shows a 422 answer under the password field', async () => {
    answer({
      '/auth/register': [
        422,
        {
          detail: [
            { type: 'string_too_long', loc: ['body', 'password'], msg: 'Password is too long' },
          ],
        },
      ],
    });
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByText('Password is too long')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Email')).not.toHaveClass('is-invalid');
  });

  it('shows an alert when the server cannot be reached', async () => {
    answer({
      '/auth/register': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    renderWithProviders(routes, '/register', AuthProvider);

    await fillAndSubmit('a@b.com', 'secret123');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
  });
});

describe('a closed registration', () => {
  const fetchMock = mockApi();
  const closed = () => {
    respondByPath(fetchMock, { '/auth/registration': [200, { open: false }] });
  };

  it('replaces the form of the register page with a message', async () => {
    closed();
    renderWithProviders(routes, '/register', AuthProvider);

    expect(await screen.findByText(/The registration is closed/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
  });

  it('offers no sign up on the login page', async () => {
    closed();
    renderWithProviders(routes, '/login', AuthProvider);

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Sign up' })).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
  });

  it('is not assumed when the question fails', async () => {
    respondByPath(fetchMock, { '/auth/registration': [500] });
    renderWithProviders(routes, '/login', AuthProvider);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument();
  });
});
