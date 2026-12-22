import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, mockApi, respondWith } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { EditCardModal } from './EditCardModal';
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

describe('EditCardModal', () => {
  const fetchMock = mockApi();
  const onClose = vi.fn();

  function renderModal() {
    saveToken('tok');
    onClose.mockReset();
    return renderWithProviders(
      [{ path: '/', element: <EditCardModal card={card} onClose={onClose} /> }],
      '/',
      AuthProvider,
    );
  }

  async function replaceFront(front: string) {
    const user = userEvent.setup();
    const field = screen.getByLabelText('Front');
    await user.clear(field);
    await user.type(field, front);
    await user.click(screen.getByRole('button', { name: 'Save' }));
  }

  it('opens with the text of the card', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Edit card' })).toBeVisible();
    expect(screen.getByLabelText('Front')).toHaveValue('cell');
    expect(screen.getByLabelText('Back')).toHaveValue('unit of life');
  });

  it('sends both sides with the method PATCH and closes', async () => {
    respondWith(fetchMock, 200, card);
    renderModal();

    await replaceFront('nucleus');

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/cards/c1');
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe('{"front":"nucleus","back":"unit of life"}');
  });

  it('keeps the text and stays open after a failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderModal();

    await replaceFront('nucleus');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByLabelText('Front')).toHaveValue('nucleus');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('says that the card is gone after the answer 404', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(404, { detail: 'The card was not found' })),
    );
    renderModal();

    await replaceFront('nucleus');

    expect(await screen.findByRole('alert')).toHaveTextContent('The card was not found');
    expect(onClose).not.toHaveBeenCalled();
  });
});
