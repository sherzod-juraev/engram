import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Page } from '../../shared/api/types';
import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { HistoryPage } from './HistoryPage';
import type { Review } from './types';

const routes = [{ path: '/cards/:cardId/history', element: <HistoryPage /> }];

const card = {
  id: 'c1',
  deck_id: 'd1',
  front: 'mitochondria',
  back: 'Makes energy',
  created_at: '2026-12-20T09:30:00Z',
  due: '2026-12-27T09:30:00Z',
  ease_factor: 2.5,
  interval_days: 6,
  repetitions: 2,
};

const deck = { id: 'd1', title: 'Biology', description: '', created_at: '2026-12-20T09:30:00Z' };

const review: Review = {
  id: 'r1',
  grade: 'good',
  reviewed_at: '2026-12-21T09:30:00Z',
  ease_factor_before: 2.5,
  ease_factor_after: 2.5,
  interval_days_before: 1,
  interval_days_after: 6,
  repetitions_before: 1,
  repetitions_after: 2,
  due_before: '2026-12-21T09:30:00Z',
  due_after: '2026-12-27T09:30:00Z',
};

/** Build the answer of the backend for one page of a list of `totalPages` pages. */
function makePage(items: Review[], page: number, totalPages: number): Page<Review> {
  return {
    items,
    total: items.length * totalPages,
    page,
    page_size: 20,
    total_pages: totalPages,
    next_page: page < totalPages ? page + 1 : null,
    previous_page: page > 1 ? page - 1 : null,
  };
}

describe('HistoryPage', () => {
  const fetchMock = mockApi();

  /** Answer the card, the deck, and the reviews by their page number. */
  function serve(pages: Record<number, Page<Review>>) {
    respondByPath(fetchMock, {
      '/cards/c1': [200, card],
      '/decks/d1': [200, deck],
      '/cards/c1/explanation': [200, { due: card.due, rule: 'first_pass', last_review: review }],
      '/cards/c1/reviews': (url) => {
        const page = pages[Number(url.searchParams.get('page'))];
        return page === undefined ? [404, { detail: 'No such page' }] : [200, page];
      },
    });
  }

  function renderPage(path = '/cards/c1/history') {
    saveToken('tok');
    return renderWithProviders(routes, path, AuthProvider);
  }

  it('shows the front of the card and what each review changed', async () => {
    serve({ 1: makePage([review], 1, 1) });

    renderPage();

    expect(await screen.findByText('mitochondria')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Reviews of the card' });
    expect(within(list).getByText('Good')).toBeInTheDocument();
    expect(list).toHaveTextContent('Interval: 1 day → 6 days');
    expect(list).toHaveTextContent('Ease factor: 2.50 → 2.50');
    expect(await screen.findByRole('link', { name: 'Biology' })).toHaveAttribute(
      'href',
      '/decks/d1',
    );
  });

  it('keeps the history when the explanation cannot be read', async () => {
    respondByPath(fetchMock, {
      '/cards/c1': [200, card],
      '/decks/d1': [200, deck],
      '/cards/c1/reviews': [200, makePage([review], 1, 1)],
      '/cards/c1/explanation': [500, { detail: 'Broken' }],
    });

    renderPage();

    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Reviews of the card' })).toBeInTheDocument();
  });

  it('says that a card without reviews has not been reviewed', async () => {
    serve({ 1: makePage([], 1, 0) });

    renderPage();

    expect(await screen.findByText('This card has not been reviewed yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Reviews of the card' })).not.toBeInTheDocument();
  });

  it('opens the next page and puts the page in the address', async () => {
    serve({
      1: makePage([review], 1, 2),
      2: makePage([{ ...review, id: 'r2', grade: 'again' }], 2, 2),
    });
    const { router } = renderPage();
    await screen.findByText('Good');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Again')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
  });

  it('opens the last page when the address names a page after it', async () => {
    serve({ 1: makePage([review], 1, 1), 5: makePage([], 5, 1) });

    const { router } = renderPage('/cards/c1/history?page=5');

    expect(await screen.findByText('Good')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('says that an unknown card was not found', async () => {
    respondByPath(fetchMock, {
      '/cards/c1': [404, { detail: 'The card was not found' }],
      '/cards/c1/reviews': [404, { detail: 'The card was not found' }],
    });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Card not found' })).toBeInTheDocument();
  });

  it('offers to try again when the history cannot be read', async () => {
    respondByPath(fetchMock, {
      '/cards/c1': [200, card],
      '/decks/d1': [200, deck],
      '/cards/c1/reviews': [500, { detail: 'Broken' }],
    });
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Try again' });

    serve({ 1: makePage([review], 1, 1) });
    await userEvent.setup().click(retry);

    expect(await screen.findByText('Good')).toBeInTheDocument();
  });
});
