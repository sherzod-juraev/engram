import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Page } from '../../shared/api/types';
import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import type { DeckSummary } from '../decks/types';
import { ReviewsPage } from './ReviewsPage';

function deck(id: string, title: string, due: number): DeckSummary {
  return { id, title, description: '', created_at: 'x', card_count: due + 1, due_count: due };
}

function pageOf(items: DeckSummary[], page = 1, totalPages = 1): Page<DeckSummary> {
  return {
    items,
    total: items.length,
    page,
    page_size: 12,
    total_pages: items.length === 0 ? 0 : totalPages,
    next_page: page < totalPages ? page + 1 : null,
    previous_page: page > 1 ? page - 1 : null,
  };
}

describe('ReviewsPage', () => {
  const fetchMock = mockApi();
  const routes = [{ path: '/reviews', element: <ReviewsPage /> }];

  beforeEach(() => {
    saveToken('tok');
  });

  it('lists the due decks with the total and a link to each review', async () => {
    respondByPath(fetchMock, {
      '/summary/decks': (url) => [
        200,
        pageOf(url.searchParams.get('due_only') === 'true' ? [deck('a', 'Biology', 1)] : []),
      ],
      '/summary/due': [200, { due_count: 1, deck_count: 1 }],
    });

    renderWithProviders(routes, '/reviews', AuthProvider);

    expect(await screen.findByText('1 card is due now in 1 deck.')).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'Decks with due cards' }));
    expect(list.getByText('1 card due')).toBeInTheDocument();
    expect(list.getByRole('link', { name: 'Review Biology' })).toHaveAttribute(
      'href',
      '/decks/a/review',
    );
  });

  it('says that nothing is due', async () => {
    respondByPath(fetchMock, {
      '/summary/decks': [200, pageOf([])],
      '/summary/due': [200, { due_count: 0, deck_count: 0 }],
    });

    renderWithProviders(routes, '/reviews', AuthProvider);

    expect(await screen.findByText('Nothing is due.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your decks' })).toHaveAttribute(
      'href',
      '/decks',
    );
  });

  it('opens the next page', async () => {
    respondByPath(fetchMock, {
      '/summary/decks': (url) => {
        const page = Number(url.searchParams.get('page'));
        return [200, pageOf([deck(String(page), `Deck ${String(page)}`, 2)], page, 2)];
      },
      '/summary/due': [200, { due_count: 4, deck_count: 2 }],
    });
    const { router } = renderWithProviders(routes, '/reviews', AuthProvider);
    await screen.findByText('Deck 1');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Deck 2')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
  });

  it('shows an error with a button to try again', async () => {
    respondByPath(fetchMock, { '/summary/decks': [400, { detail: 'Bad' }] });

    renderWithProviders(routes, '/reviews', AuthProvider);

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your reviews');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
