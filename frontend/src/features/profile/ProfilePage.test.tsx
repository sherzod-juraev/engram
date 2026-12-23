import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { readToken, saveToken } from '../auth/tokenStorage';
import { ProfilePage } from './ProfilePage';

const USER = { id: '1', email: 'a@b.com', first_name: 'Ada', last_name: null };
const routes = [{ path: '/profile', element: <ProfilePage /> }];

describe('ProfilePage', () => {
  const fetchMock = mockApi();

  async function open(answers: Parameters<typeof respondByPath>[1] = {}) {
    saveToken('old');
    respondByPath(fetchMock, { '/users/me': [200, USER], ...answers });
    renderWithProviders(routes, '/profile', AuthProvider);
    await screen.findByRole('heading', { name: 'Profile' });
    return userEvent.setup();
  }

  /** The requests that changed something, as method, path and body. */
  function changes() {
    return fetchMock.mock.calls
      .filter(([, init]) => init?.method !== 'GET')
      .map(([url, init]) => [
        init?.method,
        new URL(url as string).pathname,
        JSON.parse(init?.body as string) as unknown,
      ]);
  }

  function form(name: string) {
    return within(screen.getByRole('form', { name }));
  }

  it('saves the names and shows what the server stored', async () => {
    const user = await open({
      '/users/me': (_url, init) => [
        200,
        init?.method === 'PATCH' ? { ...USER, last_name: 'Lovelace' } : USER,
      ],
    });
    const name = form('Name');
    expect(name.getByLabelText('First name')).toHaveValue('Ada');

    await user.type(name.getByLabelText('Last name'), ' Lovelace ');
    await user.click(name.getByRole('button', { name: 'Save name' }));

    expect(await name.findByText('Your name is saved.')).toBeInTheDocument();
    expect(name.getByLabelText('Last name')).toHaveValue('Lovelace');
    expect(changes()).toEqual([
      ['PATCH', '/users/me', { first_name: 'Ada', last_name: ' Lovelace ' }],
    ]);
  });

  it('changes the email and sends the new address once', async () => {
    const user = await open({ '/users/me/email': [200, { ...USER, email: 'new@b.com' }] });
    const email = form('Email');

    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.type(email.getByLabelText('Repeat new email'), 'New@b.com');
    await user.type(email.getByLabelText('Current password'), 'secret123');
    await user.click(email.getByRole('button', { name: 'Change email' }));

    expect(await email.findByText('Your email is changed.')).toBeInTheDocument();
    expect(email.getByText('You sign in with new@b.com.')).toBeInTheDocument();
    expect(changes()).toEqual([
      ['PUT', '/users/me/email', { new_email: 'new@b.com', current_password: 'secret123' }],
    ]);
  });

  it('says that the email is taken', async () => {
    const user = await open({
      '/users/me/email': [409, { detail: 'The email is already registered' }],
    });
    const email = form('Email');

    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.type(email.getByLabelText('Repeat new email'), 'new@b.com');
    await user.type(email.getByLabelText('Current password'), 'secret123');
    await user.click(email.getByRole('button', { name: 'Change email' }));

    expect(await email.findByText('The email is already registered')).toBeInTheDocument();
  });

  it('keeps the user signed in with the new token after a password change', async () => {
    const user = await open({
      '/users/me/password': [200, { access_token: 'new', token_type: 'bearer' }],
    });
    const password = form('Password');

    await user.type(password.getByLabelText('Current password'), 'secret123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another123');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    expect(await password.findByText(/Your password is changed/)).toBeInTheDocument();
    expect(readToken()).toBe('new');
    expect(password.getByLabelText('Current password')).toHaveValue('');
    expect(changes()).toEqual([
      ['PUT', '/users/me/password', { current_password: 'secret123', new_password: 'another123' }],
    ]);
  });

  it('shows a wrong current password beside its field and stays signed in', async () => {
    const detail = [{ loc: ['body', 'current_password'], msg: 'The current password is wrong.' }];
    const user = await open({ '/users/me/password': [422, { detail }] });
    const password = form('Password');

    await user.type(password.getByLabelText('Current password'), 'wrong123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another123');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    expect(await password.findByText('The current password is wrong.')).toBeInTheDocument();
    expect(readToken()).toBe('old');
  });

  it('sends nothing when a repeated value differs', async () => {
    const user = await open();
    const email = form('Email');
    const password = form('Password');

    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.type(email.getByLabelText('Repeat new email'), 'now@b.com');
    await user.type(email.getByLabelText('Current password'), 'secret123');
    await user.click(email.getByRole('button', { name: 'Change email' }));
    await user.type(password.getByLabelText('Current password'), 'secret123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another124');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    expect(email.getByText('The two emails are not the same.')).toBeInTheDocument();
    expect(password.getByText('The two passwords are not the same.')).toBeInTheDocument();
    expect(changes()).toEqual([]);
  });

  it('shows the passwords on request', async () => {
    const user = await open();
    const password = form('Password');

    await user.click(password.getByLabelText('Show passwords'));

    expect(password.getByLabelText('New password')).toHaveAttribute('type', 'text');
  });
});
