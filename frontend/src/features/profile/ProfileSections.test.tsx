import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { readToken, saveToken } from '../auth/tokenStorage';
import { ProfileSections } from './ProfileSections';

const USER = { id: '1', email: 'a@b.com', first_name: 'Ada', last_name: null };
const routes = [{ path: '/settings', element: <ProfileSections /> }];

describe('ProfileSections', () => {
  const fetchMock = mockApi();

  async function open(answers: Parameters<typeof respondByPath>[1] = {}) {
    saveToken('old');
    respondByPath(fetchMock, { '/users/me': [200, USER], ...answers });
    renderWithProviders(routes, '/settings', AuthProvider);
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

  /** Open the dialog of one change and return the queries inside it. */
  async function dialog(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click(screen.getByRole('button', { name }));
    return within(screen.getByRole('dialog'));
  }

  async function expectClosed() {
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  }

  it('shows the values and no form', async () => {
    await open();

    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.getByText('a@b.com')).toBeInTheDocument();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it('says that no name is set', async () => {
    await open({ '/users/me': [200, { ...USER, first_name: null }] });

    expect(await screen.findByText('Not set')).toBeInTheDocument();
  });

  it('saves the names and shows what the server stored', async () => {
    const user = await open({
      '/users/me': (_url, init) => [
        200,
        init?.method === 'PATCH' ? { ...USER, last_name: 'Lovelace' } : USER,
      ],
    });
    const name = await dialog(user, 'Edit name');
    expect(name.getByLabelText('First name')).toHaveValue('Ada');

    await user.type(name.getByLabelText('Last name'), ' Lovelace ');
    await user.click(name.getByRole('button', { name: 'Save name' }));

    await expectClosed();
    expect(screen.getByRole('alert')).toHaveTextContent('Your name is saved.');
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(changes()).toEqual([
      ['PATCH', '/users/me', { first_name: 'Ada', last_name: ' Lovelace ' }],
    ]);
  });

  it('changes the email and sends the new address once', async () => {
    const user = await open({ '/users/me/email': [200, { ...USER, email: 'new@b.com' }] });
    const email = await dialog(user, 'Change email');

    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.type(email.getByLabelText('Repeat new email'), 'New@b.com');
    await user.type(email.getByLabelText('Current password'), 'secret123');
    await user.click(email.getByRole('button', { name: 'Change email' }));

    await expectClosed();
    expect(screen.getByRole('alert')).toHaveTextContent('Your email is changed.');
    expect(screen.getByText('new@b.com')).toBeInTheDocument();
    expect(changes()).toEqual([
      ['PUT', '/users/me/email', { new_email: 'new@b.com', current_password: 'secret123' }],
    ]);
  });

  it('says that the email is taken and stays open', async () => {
    const user = await open({
      '/users/me/email': [409, { detail: 'The email is already registered' }],
    });
    const email = await dialog(user, 'Change email');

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
    const password = await dialog(user, 'Change password');

    await user.type(password.getByLabelText('Current password'), 'secret123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another123');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    await expectClosed();
    expect(screen.getByRole('alert')).toHaveTextContent('Your password is changed');
    expect(readToken()).toBe('new');
    expect(changes()).toEqual([
      ['PUT', '/users/me/password', { current_password: 'secret123', new_password: 'another123' }],
    ]);
  });

  it('shows a wrong current password beside its field and stays signed in', async () => {
    const detail = [{ loc: ['body', 'current_password'], msg: 'The current password is wrong.' }];
    const user = await open({ '/users/me/password': [422, { detail }] });
    const password = await dialog(user, 'Change password');

    await user.type(password.getByLabelText('Current password'), 'wrong123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another123');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    expect(await password.findByText('The current password is wrong.')).toBeInTheDocument();
    expect(readToken()).toBe('old');
  });

  it('sends nothing when the two emails differ', async () => {
    const user = await open();
    const email = await dialog(user, 'Change email');

    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.type(email.getByLabelText('Repeat new email'), 'now@b.com');
    await user.type(email.getByLabelText('Current password'), 'secret123');
    await user.click(email.getByRole('button', { name: 'Change email' }));

    expect(email.getByText('The two emails are not the same.')).toBeInTheDocument();
    expect(changes()).toEqual([]);
  });

  it('sends nothing when the two passwords differ', async () => {
    const user = await open();
    const password = await dialog(user, 'Change password');

    await user.type(password.getByLabelText('Current password'), 'secret123');
    await user.type(password.getByLabelText('New password'), 'another123');
    await user.type(password.getByLabelText('Repeat new password'), 'another124');
    await user.click(password.getByRole('button', { name: 'Change password' }));

    expect(password.getByText('The two passwords are not the same.')).toBeInTheDocument();
    expect(changes()).toEqual([]);
  });

  it('shows the passwords on request', async () => {
    const user = await open();
    const password = await dialog(user, 'Change password');

    await user.click(password.getByLabelText('Show passwords'));

    expect(password.getByLabelText('New password')).toHaveAttribute('type', 'text');
  });

  it('starts with empty fields when a dialog opens again', async () => {
    const user = await open();
    const email = await dialog(user, 'Change email');
    await user.type(email.getByLabelText('New email'), 'new@b.com');
    await user.click(email.getByRole('button', { name: 'Cancel' }));
    await expectClosed();

    const again = await dialog(user, 'Change email');

    expect(again.getByLabelText('New email')).toHaveValue('');
  });
});
