import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { CreateCardModal } from './CreateCardModal';

describe('CreateCardModal', () => {
  const fetchMock = mockApi();
  const onCreated = vi.fn();

  function renderForm() {
    saveToken('tok');
    onCreated.mockReset();
    return renderWithProviders(
      [
        {
          path: '/',
          element: <CreateCardModal deckId="d1" onClose={vi.fn()} onCreated={onCreated} />,
        },
      ],
      '/',
      AuthProvider,
    );
  }

  async function fillAndSubmit(front: string, back: string) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Front'), front);
    await user.type(screen.getByLabelText('Back'), back);
    await user.click(screen.getByRole('button', { name: 'Create card' }));
  }

  it('sends both sides to the deck with the token', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'c1' }));
    renderForm();

    await fillAndSubmit('cell', 'unit of life');

    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/decks/d1/cards');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"front":"cell","back":"unit of life"}');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('clears the fields and returns the cursor to the front after a success', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { id: 'c1' }));
    renderForm();

    await fillAndSubmit('cell', 'unit of life');

    await vi.waitFor(() => {
      expect(screen.getByLabelText('Front')).toHaveFocus();
    });
    expect(screen.getByLabelText('Front')).toHaveValue('');
    expect(screen.getByLabelText('Back')).toHaveValue('');
  });

  it('stays open and counts the cards that were added', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(201, { id: 'c1' })));
    renderForm();

    await fillAndSubmit('cell', 'unit of life');
    expect(await screen.findByText('1 card added.')).toBeInTheDocument();
    await fillAndSubmit('gene', 'unit of heredity');

    expect(await screen.findByText('2 cards added.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('locks the fields and the button while the request runs', async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderForm();

    await fillAndSubmit('cell', 'unit of life');

    expect(await screen.findByRole('button', { name: 'Creating...' })).toBeDisabled();
    expect(screen.getByLabelText('Front')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Back')).toHaveAttribute('readonly');
  });

  it('shows a 422 answer under the field that it names and keeps the text', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        detail: [
          { type: 'string_too_short', loc: ['body', 'back'], msg: 'Back is empty', input: ' ' },
        ],
      }),
    );
    renderForm();

    await fillAndSubmit('cell', ' ');

    expect(await screen.findByText('Back is empty')).toBeVisible();
    expect(screen.getByLabelText('Back')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Front')).not.toHaveClass('is-invalid');
    expect(screen.getByLabelText('Front')).toHaveValue('cell');
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows a lost network in an alert and keeps the text', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderForm();

    await fillAndSubmit('cell', 'unit of life');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByLabelText('Front')).toHaveValue('cell');
    expect(screen.getByLabelText('Back')).toHaveValue('unit of life');
  });
});
