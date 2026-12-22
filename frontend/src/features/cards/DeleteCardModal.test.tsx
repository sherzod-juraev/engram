import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { mockApi, respondWith } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { DeleteCardModal } from './DeleteCardModal';
import type { Card } from './types';

const card: Card = {
  id: 'c1',
  deck_id: 'd1',
  front: 'cell',
  back: 'unit of life',
  created_at: '2026-12-20T09:30:00Z',
  due: '2026-12-21T09:30:00Z',
  ease_factor: 2.5,
  interval_days: 0,
  repetitions: 0,
};

describe('DeleteCardModal', () => {
  const fetchMock = mockApi();
  const onClose = vi.fn();

  function renderModal() {
    saveToken('tok');
    onClose.mockReset();
    return renderWithProviders(
      [{ path: '/', element: <DeleteCardModal card={card} onClose={onClose} /> }],
      '/',
      AuthProvider,
    );
  }

  async function pressDelete() {
    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));
  }

  it('sends nothing on Cancel', async () => {
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a DELETE and closes after the answer 204', async () => {
    respondWith(fetchMock, 204);
    renderModal();

    await pressDelete();

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/cards/c1');
    expect(init?.method).toBe('DELETE');
  });

  it('counts a 404 answer as a success', async () => {
    respondWith(fetchMock, 404, { detail: 'The card was not found' });
    renderModal();

    await pressDelete();

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('stays open with the message after another error', async () => {
    respondWith(fetchMock, 500, { detail: 'Internal error' });
    renderModal();

    await pressDelete();

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal error');
    expect(onClose).not.toHaveBeenCalled();
  });
});
