import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { jsonResponse, mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { CreateDeckModal } from './CreateDeckModal';

describe('CreateDeckModal', () => {
  const fetchMock = mockApi();
  const onCreated = vi.fn();
  const onClose = vi.fn();

  function renderForm() {
    saveToken('tok');
    onCreated.mockReset();
    onClose.mockReset();
    return renderWithProviders(
      [{ path: '/', element: <CreateDeckModal onClose={onClose} onCreated={onCreated} /> }],
      '/',
      AuthProvider,
    );
  }

  async function fillAndSubmit(title: string, description = '') {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Title'), title);
    if (description !== '') {
      await user.type(screen.getByLabelText('Description (optional)'), description);
    }
    await user.click(screen.getByRole('button', { name: 'Create deck' }));
  }

  it('shows the fields and the button', () => {
    renderForm();

    expect(screen.getByLabelText('Title')).toBeInTheDocument();
    expect(screen.getByLabelText('Description (optional)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create deck' })).toBeEnabled();
  });

  it('puts the cursor into the title', () => {
    renderForm();

    expect(screen.getByLabelText('Title')).toHaveFocus();
  });

  it('stops the browser from sending the form itself', () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderForm();
    const form = screen.getByRole('button', { name: 'Create deck' }).closest('form');
    if (form === null) {
      throw new Error('The button is not inside a form.');
    }

    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.submit(form)).toBe(false);
  });

  it('sends the typed values with the token', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { id: '1', title: 'Biology', description: 'Cells', created_at: 'now' }),
    );
    renderForm();

    await fillAndSubmit('Biology', 'Cells');

    await screen.findByRole('button', { name: 'Create deck' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/decks');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"title":"Biology","description":"Cells"}');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('tells the page and closes after a success', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(201, { id: '1', title: 'Biology', description: '', created_at: 'now' }),
    );
    renderForm();

    await fillAndSubmit('Biology', 'Cells');

    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables the button while the request runs', async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    renderForm();

    await fillAndSubmit('Biology');

    expect(await screen.findByRole('button', { name: 'Creating...' })).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a 409 answer under the title field and keeps the text', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, { detail: 'You already have a deck with this title' }),
    );
    renderForm();

    await fillAndSubmit('Biology', 'Cells');

    expect(await screen.findByText('You already have a deck with this title')).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Title')).toHaveValue('Biology');
    expect(screen.getByLabelText('Description (optional)')).toHaveValue('Cells');
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows a 422 answer under the field that it names', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        detail: [
          { type: 'string_too_short', loc: ['body', 'title'], msg: 'Title is empty', input: ' ' },
        ],
      }),
    );
    renderForm();

    await fillAndSubmit(' ');

    expect(await screen.findByText('Title is empty')).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveClass('is-invalid');
    expect(screen.getByLabelText('Description (optional)')).not.toHaveClass('is-invalid');
  });

  it('shows a lost network in an alert and keeps the text', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderForm();

    await fillAndSubmit('Biology');

    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');
    expect(screen.getByLabelText('Title')).toHaveValue('Biology');
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('removes the old message when the next try succeeds', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(409, { detail: 'Title is taken' }));
    renderForm();
    await fillAndSubmit('Biology');
    await screen.findByText('Title is taken');
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        jsonResponse(201, { id: '1', title: 'Biology 2', description: '', created_at: 'now' }),
      ),
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Create deck' }));

    await vi.waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText('Title is taken')).not.toBeInTheDocument();
  });
});
