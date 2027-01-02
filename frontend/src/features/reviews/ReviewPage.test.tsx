import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { jsonResponse, mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import type { Card } from '../cards/types';
import { ReviewPage } from './ReviewPage';

const deck = { id: 'd1', title: 'Biology', description: '', created_at: '2026-12-20T09:30:00Z' };

function makeCard(front: string): Card {
  return {
    id: `id-${front}`,
    deck_id: 'd1',
    front,
    back: `Back of ${front}`,
    created_at: '2026-12-20T09:30:00Z',
    due: '2026-12-21T09:30:00Z',
    ease_factor: 2.5,
    interval_days: 0,
    repetitions: 0,
  };
}

describe('ReviewPage', () => {
  const fetchMock = mockApi();

  /** A backend with a queue of due cards. A review removes the first card of the queue. */
  function serve(fronts: string[]) {
    const queue = fronts.map(makeCard);
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards/due': () => [200, [...queue]],
      ...Object.fromEntries(
        queue.map((card) => [
          `/cards/${card.id}/reviews`,
          () => {
            queue.shift();
            return [201, card] as const;
          },
        ]),
      ),
    });
  }

  function renderPage() {
    saveToken('tok');
    return renderWithProviders(
      [{ path: '/reviews/:deckId', element: <ReviewPage /> }],
      '/reviews/d1',
      AuthProvider,
    );
  }

  it('hides the back and the grades until the user asks for the answer', async () => {
    serve(['cell']);
    renderPage();
    expect(await screen.findByText('cell')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Review: Biology' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reviews' })).toHaveAttribute('href', '/reviews');
    expect(screen.queryByText('Back of cell')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Good' })).not.toBeInTheDocument();
    expect(screen.getByText('cell').closest('.card')).not.toHaveClass('card-turn');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Show answer' }));

    expect(screen.getByText('Back of cell')).toBeInTheDocument();
    expect(screen.getByText('cell').closest('.card')).toHaveClass('card-turn');
    for (const name of ['Again', 'Hard', 'Good', 'Easy']) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
  });

  it('sends the grade and shows the next card with its answer hidden', async () => {
    serve(['cell', 'gene']);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));

    await user.click(screen.getByRole('button', { name: 'Hard' }));

    expect(await screen.findByText('gene')).toBeInTheDocument();
    expect(screen.queryByText('Back of gene')).not.toBeInTheDocument();
    const review = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(review?.[0]).toBe('http://api.test/cards/id-cell/reviews');
    expect(review?.[1]?.body).toBe('{"grade":"hard"}');
  });

  it('says that no card is due after the last one', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByText('No card of this deck is due now.')).toBeInTheDocument();
  });

  it('turns the grades off while the request runs', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    fetchMock.mockReturnValue(new Promise(() => undefined));

    await user.click(screen.getByRole('button', { name: 'Good' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled();
    });
    expect(screen.getByRole('button', { name: 'Again' })).toBeDisabled();
  });

  it('keeps the card and shows a message when the grade is not saved', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The grade was not saved');
    expect(screen.getByText('Back of cell')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
  });

  it('moves on when the card was already graded elsewhere', async () => {
    const queue = [makeCard('cell'), makeCard('gene')];
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards/due': () => [200, [...queue]],
      '/cards/id-cell/reviews': () => {
        queue.shift();
        return [409, { detail: 'The card is not due yet' }] as const;
      },
    });
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByText('gene')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('hides the graded card when the list cannot be read again', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Show answer' }));
    fetchMock.mockImplementation((_input, init) =>
      Promise.resolve(
        init?.method === 'POST'
          ? jsonResponse(201, makeCard('cell'))
          : jsonResponse(400, { detail: 'Bad request' }),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Good' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the due cards');
    expect(screen.queryByText('cell')).not.toBeInTheDocument();
  });

  /** The bodies of the reviews that reached the backend. */
  function sentGrades() {
    return fetchMock.mock.calls
      .filter(([, init]) => init?.method === 'POST')
      .map(([, init]) => init?.body);
  }

  it('shows the answer with Space and grades with a number key', async () => {
    serve(['cell', 'gene']);
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('cell');

    await user.keyboard(' ');
    expect(screen.getByText('Back of cell')).toBeInTheDocument();
    await user.keyboard('4');

    expect(await screen.findByText('gene')).toBeInTheDocument();
    expect(sentGrades()).toEqual(['{"grade":"easy"}']);
  });

  it('ignores a number key before the answer and a shortcut of the browser', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('cell');

    await user.keyboard('3');
    await user.keyboard(' ');
    await user.keyboard('{Control>}1{/Control}{Alt>}2{/Alt}{Meta>}3{/Meta}5');

    expect(screen.getByRole('button', { name: 'Good' })).toBeEnabled();
    expect(sentGrades()).toEqual([]);
  });

  it('sends one grade for two quick key presses', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('cell');
    await user.keyboard(' ');
    fetchMock.mockReturnValue(new Promise(() => undefined));

    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: '2' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Good' })).toBeDisabled();
    });
    expect(sentGrades()).toEqual(['{"grade":"again"}']);
  });

  it('ignores a key that is held down', async () => {
    serve(['cell']);
    renderPage();
    await screen.findByText('cell');

    fireEvent.keyDown(window, { key: ' ', repeat: true });
    expect(screen.queryByText('Back of cell')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '1', repeat: true });

    expect(screen.getByText('Back of cell')).toBeInTheDocument();
    expect(sentGrades()).toEqual([]);
  });

  it('lets a grade be sent again after a failure', async () => {
    serve(['cell']);
    renderPage();
    const user = userEvent.setup();
    await screen.findByText('cell');
    await user.keyboard(' ');
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await user.keyboard('3');
    await screen.findByRole('alert');
    await user.keyboard('3');

    await waitFor(() => {
      expect(sentGrades()).toHaveLength(2);
    });
  });

  it('says that the deck was not found', async () => {
    respondByPath(fetchMock, {});

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Deck not found' })).toBeInTheDocument();
  });
});
