import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { EditDeckModal } from './EditDeckModal';
import type { DeckSummary } from './types';

const deck: DeckSummary = {
  id: 'abc',
  title: 'Biology',
  description: 'Cells',
  created_at: '2026-12-20T09:30:00Z',
  card_count: 3,
  due_count: 1,
};

describe('EditDeckModal', () => {
  const fetchMock = mockApi();
  const onClose = vi.fn();

  function renderModal() {
    saveToken('tok');
    onClose.mockReset();
    return renderWithProviders(
      [{ path: '/', element: <EditDeckModal deck={deck} onClose={onClose} /> }],
      '/',
      AuthProvider,
    );
  }

  async function replaceTitle(title: string) {
    const user = userEvent.setup();
    const field = screen.getByLabelText('Title');
    await user.clear(field);
    await user.type(field, title);
    await user.click(screen.getByRole('button', { name: 'Save' }));
  }

  it('opens with the values of the deck', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Edit deck' })).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveValue('Biology');
    expect(screen.getByLabelText('Description (optional)')).toHaveValue('Cells');
  });

  it('stops the browser from sending the form itself', () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderModal();
    const form = screen.getByRole('button', { name: 'Save' }).closest('form');
    if (form === null) {
      throw new Error('The button is not inside a form.');
    }

    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.submit(form)).toBe(false);
  });

  it('sends both fields to the deck with the method PATCH and the token', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        jsonResponse(200, { id: 'abc', title: 'Zoology', description: 'Cells', created_at: 'x' }),
      ),
    );
    renderModal();

    await replaceTitle('Zoology');

    await vi.waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/decks/abc');
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe('{"title":"Zoology","description":"Cells"}');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('disables Save while the request runs', async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderModal();

    await replaceTitle('Zoology');

    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on Cancel and sends nothing', async () => {
    renderModal();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a 409 answer under the title, keeps the text and stays open', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(409, { detail: 'You already have a deck with this title' })),
    );
    renderModal();

    await replaceTitle('Zoology');

    expect(await screen.findByText('You already have a deck with this title')).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Title')).toHaveValue('Zoology');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows a 422 answer under the field that it names', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        jsonResponse(422, {
          detail: [
            {
              type: 'string_too_long',
              loc: ['body', 'description'],
              msg: 'Description is too long',
              input: 'x',
            },
          ],
        }),
      ),
    );
    renderModal();

    await replaceTitle('Zoology');

    expect(await screen.findByText('Description is too long')).toBeVisible();
    expect(screen.getByLabelText('Description (optional)')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Title')).not.toHaveClass('is-invalid');
  });

  it('shows a missing deck (404) in an alert inside the dialog', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(jsonResponse(404, { detail: 'The deck was not found' })),
    );
    renderModal();

    await replaceTitle('Zoology');

    expect(await screen.findByRole('alert')).toHaveTextContent('The deck was not found');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows a lost network in an alert and keeps the text', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderModal();

    await replaceTitle('Zoology');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByLabelText('Title')).toHaveValue('Zoology');
  });
});
