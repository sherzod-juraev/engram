import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { DeleteDeckModal } from './DeleteDeckModal';
import type { DeckSummary } from './types';

const deck: DeckSummary = {
  id: 'abc',
  title: 'Biology',
  description: '',
  created_at: '2026-12-20T09:30:00Z',
  card_count: 3,
  due_count: 1,
};

describe('DeleteDeckModal', () => {
  const fetchMock = mockApi();
  const onClose = vi.fn();

  function renderModal(overrides: Partial<DeckSummary> = {}) {
    saveToken('tok');
    onClose.mockReset();
    return renderWithProviders(
      [
        {
          path: '/',
          element: <DeleteDeckModal deck={{ ...deck, ...overrides }} onClose={onClose} />,
        },
      ],
      '/',
      AuthProvider,
    );
  }

  it('names the deck and the number of cards that go with it', () => {
    renderModal();

    const dialog = screen.getByRole('dialog', { name: 'Delete deck' });
    expect(dialog).toHaveTextContent('Delete the deck "Biology"?');
    expect(dialog).toHaveTextContent('Its 3 cards will be deleted too.');
    expect(dialog).toHaveTextContent('This cannot be undone.');
  });

  it('uses the singular for one card', () => {
    renderModal({ card_count: 1 });

    expect(screen.getByRole('dialog')).toHaveTextContent('Its 1 card will be deleted too.');
  });

  it('says so when the deck has no cards', () => {
    renderModal({ card_count: 0 });

    expect(screen.getByRole('dialog')).toHaveTextContent('The deck has no cards.');
    expect(screen.getByRole('dialog')).not.toHaveTextContent('will be deleted too');
  });

  it('sends nothing until the user presses Delete', async () => {
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a DELETE with the token and closes after the answer 204', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(204)));
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/decks/abc');
    expect(init?.method).toBe('DELETE');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('disables the button while the request runs', async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('button', { name: 'Deleting...' })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('counts a 404 answer as a success, because the deck is gone', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(404, { detail: 'The deck was not found' })),
    );
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps the dialog open and shows the message after another error', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(500, { detail: 'Internal error' })),
    );
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal error');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it('shows a lost network in an alert', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(onClose).not.toHaveBeenCalled();
  });
});
