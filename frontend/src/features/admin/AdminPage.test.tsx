import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { AdminPage } from './AdminPage';

const ANN = {
  id: '1',
  email: 'ann@example.com',
  first_name: 'Ann',
  last_name: 'Lee',
  created_at: '2026-01-02T10:00:00Z',
  is_admin: true,
  blocked_at: null,
  block_reason: null,
};

function page(items: object[], extra: object = {}) {
  return {
    items,
    total: items.length,
    page: 1,
    page_size: 20,
    total_pages: items.length === 0 ? 0 : 1,
    next_page: null,
    previous_page: null,
    ...extra,
  };
}

describe('AdminPage', () => {
  const fetchMock = mockApi();

  function renderPage(path = '/admin') {
    saveToken('tok');
    return renderWithProviders([{ path: '/admin', element: <AdminPage /> }], path, AuthProvider);
  }

  /** The query of every request that read the list. */
  function queries() {
    return fetchMock.mock.calls
      .filter(([url, init]) => init?.method !== 'POST' && !(url as string).includes('/stats'))
      .map(([url]) => new URL(url as string).searchParams);
  }

  it('shows the accounts of the page', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([ANN, { ...ANN, id: '2', first_name: null, last_name: null }])],
    });

    renderPage();

    expect(await screen.findByText('Ann Lee')).toBeInTheDocument();
    expect(screen.getByText('No name')).toBeInTheDocument();
    expect(screen.getAllByText('ann@example.com')).toHaveLength(2);
    expect(queries()[0]?.toString()).toBe('page=1&page_size=20&sort=newest');
  });

  it('reads the search, the order and the page from the address', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([ANN], { page: 2, total_pages: 2, previous_page: 1 })],
    });

    renderPage('/admin?search=ann&sort=name_desc&page=2');

    await screen.findByText('Ann Lee');
    expect(screen.getByRole('searchbox')).toHaveValue('ann');
    expect(screen.getByRole('combobox', { name: 'Sort the accounts' })).toHaveValue('name_desc');
    expect(queries()[0]?.toString()).toBe('page=2&page_size=20&sort=name_desc&search=ann');
  });

  it('sends the search after a pause and starts at page 1', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([ANN], { total_pages: 2, next_page: 2 })],
    });
    const { router } = renderPage('/admin?sort=oldest&page=2');

    await userEvent.type(screen.getByRole('searchbox'), 'a&b');

    await expect.poll(() => router.state.location.search).toBe('?sort=oldest&search=a%26b');
    await expect.poll(() => queries().at(-1)?.get('search')).toBe('a&b');
    // One request for the first view and one for the finished text, none for single letters.
    expect(queries().map((query) => query.get('search'))).toEqual([null, 'a&b']);
  });

  it('changes the order and keeps the search', async () => {
    respondByPath(fetchMock, { '/admin/users': [200, page([ANN])] });
    const { router } = renderPage('/admin?search=ann');

    await userEvent.selectOptions(screen.getByRole('combobox'), 'Name, A to Z');

    expect(router.state.location.search).toBe('?search=ann&sort=name_asc');
  });

  it('goes to the last page when the address is after it', async () => {
    respondByPath(fetchMock, { '/admin/users': [200, page([], { page: 5, total_pages: 2 })] });

    const { router } = renderPage('/admin?search=ann&page=5');

    await expect.poll(() => router.state.location.search).toBe('?search=ann&page=2');
  });

  it('says when nothing matches', async () => {
    respondByPath(fetchMock, { '/admin/users': [200, page([])] });

    renderPage('/admin?search=zz');

    expect(await screen.findByText('No account matches the search.')).toBeInTheDocument();
  });

  async function fillNewAccount() {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New account' }));
    await user.type(screen.getByLabelText('Email'), 'demo@example.com');
    await user.type(screen.getByLabelText('Password'), 'long enough');
    await user.type(screen.getByLabelText('First name (optional)'), 'Demo');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
  }

  it('creates an account and shows the plain list again', async () => {
    respondByPath(fetchMock, {
      '/admin/users': (_url, init) => (init?.method === 'POST' ? [201, ANN] : [200, page([ANN])]),
    });
    const { router } = renderPage('/admin?search=ann');

    await fillNewAccount();

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.search).toBe('');
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post?.[1]?.body).toBe(
      '{"email":"demo@example.com","password":"long enough","first_name":"Demo","last_name":""}',
    );
  });

  it('has no menu of actions for an admin account', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([ANN, { ...ANN, id: '2', email: 'bo@x.com', is_admin: false }])],
    });

    renderPage();

    expect(await screen.findByRole('button', { name: 'Actions for bo@x.com' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions for ann@example.com' }),
    ).not.toBeInTheDocument();
  });

  async function chooseDelete() {
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for ann@example.com' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    // The dialog has its own button with the same name as the item of the menu.
    const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' });
    return { user, confirm };
  }

  const BOB_LIKE = { ...ANN, is_admin: false };

  it('deletes an account only after a confirmation', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([BOB_LIKE])],
      '/admin/users/1': [204],
    });
    renderPage();
    const { user, confirm } = await chooseDelete();
    const deletes = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE');
    expect(deletes()).toHaveLength(0);

    await user.click(confirm);

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(deletes()).toHaveLength(1);
  });

  it('shows why an account was not deleted', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([BOB_LIKE])],
      '/admin/users/1': [409, { detail: 'An admin account cannot be deleted' }],
    });
    renderPage();
    const { user, confirm } = await chooseDelete();

    await user.click(confirm);

    expect(await screen.findByText('An admin account cannot be deleted')).toBeInTheDocument();
  });

  it('keeps the dialog open and names a taken email', async () => {
    respondByPath(fetchMock, {
      '/admin/users': (_url, init) =>
        init?.method === 'POST'
          ? [409, { detail: 'The email is already registered' }]
          : [200, page([ANN])],
    });
    renderPage();

    await fillNewAccount();

    expect(await screen.findByText('The email is already registered')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('demo@example.com');
  });

  const BLOCKED = { ...BOB_LIKE, blocked_at: '2026-02-03T10:00:00Z', block_reason: 'Spam' };

  async function choose(action: 'Block' | 'Unblock') {
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Actions for ann@example.com' }));
    await user.click(screen.getByRole('button', { name: action }));
    const dialog = within(screen.getByRole('dialog'));
    return { user, dialog, confirm: dialog.getByRole('button', { name: action }) };
  }

  const requests = (method: string) =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === method);

  it('marks a blocked account', async () => {
    respondByPath(fetchMock, { '/admin/users': [200, page([BLOCKED])] });

    renderPage();

    expect(await screen.findByText('Blocked')).toBeInTheDocument();
  });

  it('blocks an account with a reason and reads the list again', async () => {
    let row: object = BOB_LIKE;
    respondByPath(fetchMock, {
      '/admin/users': () => [200, page([row])],
      '/admin/users/1/block': () => {
        row = BLOCKED;
        return [200, BLOCKED];
      },
    });
    renderPage();
    const { user, dialog, confirm } = await choose('Block');

    await user.type(dialog.getByLabelText('Reason'), 'Spam');
    await user.click(confirm);

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(requests('PUT')[0]?.[1]?.body).toBe('{"reason":"Spam"}');
    expect(await screen.findByText('Blocked')).toBeInTheDocument();
  });

  it('sends no block without a reason', async () => {
    respondByPath(fetchMock, { '/admin/users': [200, page([BOB_LIKE])] });
    renderPage();
    const { user, confirm } = await choose('Block');

    await user.click(confirm);

    expect(requests('PUT')).toHaveLength(0);
  });

  it('shows a refused reason under the field and keeps the text', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([BOB_LIKE])],
      '/admin/users/1/block': [
        422,
        { detail: [{ loc: ['body', 'reason'], msg: 'The reason is too short' }] },
      ],
    });
    renderPage();
    const { user, dialog, confirm } = await choose('Block');

    await user.type(dialog.getByLabelText('Reason'), ' ');
    await user.click(confirm);

    expect(await screen.findByText('The reason is too short')).toBeInTheDocument();
    expect(dialog.getByLabelText('Reason')).toHaveClass('is-invalid');
    expect(dialog.getByLabelText('Reason')).toHaveValue(' ');
  });

  it('reads the list again when the account to block is gone', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([BOB_LIKE])],
      '/admin/users/1/block': [404, { detail: 'The account was not found' }],
    });
    renderPage();
    const { user, dialog, confirm } = await choose('Block');
    const reads = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'GET').length;
    const before = reads();

    await user.type(dialog.getByLabelText('Reason'), 'Spam');
    await user.click(confirm);

    expect(await screen.findByText('The account was not found')).toBeInTheDocument();
    await expect.poll(reads).toBeGreaterThan(before);
  });

  it('shows the reason and unblocks only after a confirmation', async () => {
    respondByPath(fetchMock, {
      '/admin/users': [200, page([BLOCKED])],
      '/admin/users/1/block': [200, BOB_LIKE],
    });
    renderPage();
    const { user, dialog, confirm } = await choose('Unblock');
    expect(dialog.getByText('Spam')).toBeInTheDocument();
    expect(requests('DELETE')).toHaveLength(0);

    await user.click(confirm);

    await expect.poll(() => screen.queryByRole('dialog')).toBeNull();
    expect(requests('DELETE')).toHaveLength(1);
  });
});
