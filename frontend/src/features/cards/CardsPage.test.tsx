import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Page } from '../../shared/api/types';
import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { CardsPage } from './CardsPage';
import type { Card } from './types';

const routes = [
  { path: '/decks', element: <h1>Decks stub</h1> },
  { path: '/decks/:deckId', element: <CardsPage /> },
];

const deck = { id: 'd1', title: 'Biology', description: '', created_at: '2026-12-20T09:30:00Z' };

function makeCard(front: string, back = `Back of ${front}`): Card {
  return {
    id: `id-${front}`,
    deck_id: 'd1',
    front,
    back,
    created_at: '2026-12-20T09:30:00Z',
    due: '2026-12-21T09:30:00Z',
    ease_factor: 2.5,
    interval_days: 0,
    repetitions: 0,
  };
}

/** Build the answer of the backend for one page of a list of `totalPages` pages. */
function makePage(items: Card[], page: number, totalPages: number): Page<Card> {
  return {
    items,
    total: items.length * totalPages,
    page,
    page_size: 10,
    total_pages: totalPages,
    next_page: page < totalPages ? page + 1 : null,
    previous_page: page > 1 ? page - 1 : null,
  };
}

const threePages: Record<number, Page<Card>> = {
  1: makePage([makeCard('First')], 1, 3),
  2: makePage([makeCard('Second')], 2, 3),
  3: makePage([makeCard('Third')], 3, 3),
};

describe('CardsPage', () => {
  const fetchMock = mockApi();

  /** Answer the deck, and the cards by their page number. A page that is not in the table is 404. */
  function serve(pages: Record<number, Page<Card>>) {
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': (url) => {
        const page = pages[Number(url.searchParams.get('page'))];
        return page === undefined ? [404, { detail: 'No such page' }] : [200, page];
      },
    });
  }

  function requestedPages() {
    return fetchMock.mock.calls
      .map(([input]) => new URL(typeof input === 'string' ? input : 'http://invalid'))
      .filter((url) => url.pathname === '/decks/d1/cards')
      .map((url) => url.searchParams.get('page'));
  }

  function renderPage(path = '/decks/d1') {
    saveToken('tok');
    return renderWithProviders(routes, path, AuthProvider);
  }

  it('shows a spinner, and then the title of the deck and both sides of each card', async () => {
    serve({ 1: makePage([makeCard('mitochondria', 'Makes energy'), makeCard('nucleus')], 1, 1) });

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading cards...');
    expect(await screen.findByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.getByText('mitochondria')).toBeInTheDocument();
    expect(screen.getByText('Makes energy')).toBeInTheDocument();
    expect(screen.getByText('nucleus')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Cards of the deck' })).getAllByRole('listitem'),
    ).toHaveLength(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps showing the spinner until the title of the deck is known', async () => {
    fetchMock.mockImplementation((input) =>
      typeof input === 'string' && input.endsWith('/decks/d1')
        ? new Promise(() => undefined)
        : Promise.resolve(
            new Response(JSON.stringify(makePage([makeCard('First')], 1, 1)), { status: 200 }),
          ),
    );
    renderPage();
    await waitFor(() => {
      expect(requestedPages()).toEqual(['1']);
    });

    // The cards are here, but the title is not, so the page does not show a general title first.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('First')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Cards' })).not.toBeInTheDocument();
  });

  it('links back to the decks', async () => {
    serve({ 1: makePage([makeCard('First')], 1, 1) });
    renderPage();
    await screen.findByRole('heading', { name: 'Biology' });

    await userEvent.setup().click(screen.getByRole('link', { name: /Decks/ }));

    expect(await screen.findByRole('heading', { name: 'Decks stub' })).toBeInTheDocument();
  });

  it('asks for the deck and for page 1 of its cards with the page size and the token', async () => {
    serve({ 1: makePage([makeCard('First')], 1, 1) });

    renderPage();
    await screen.findByText('First');

    const urls = fetchMock.mock.calls.map(([input]) => (typeof input === 'string' ? input : ''));
    expect(urls).toContain('http://api.test/decks/d1');
    expect(urls).toContain('http://api.test/decks/d1/cards?page=1&page_size=10');
    for (const [, init] of fetchMock.mock.calls) {
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
    }
  });

  it('shows no controls when there is only one page', async () => {
    serve({ 1: makePage([makeCard('First')], 1, 1) });

    renderPage();
    await screen.findByText('First');

    expect(screen.queryByRole('navigation', { name: 'Pages of cards' })).not.toBeInTheDocument();
  });

  it('opens the next page on Next and puts the page in the address', async () => {
    serve(threePages);
    const { router } = renderPage();
    await screen.findByText('First');
    expect(screen.getByRole('navigation', { name: 'Pages of cards' })).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText('Second')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(requestedPages()).toEqual(['1', '2']);
  });

  it('opens the page that the address names', async () => {
    serve(threePages);

    renderPage('/decks/d1?page=2');

    expect(await screen.findByText('Second')).toBeInTheDocument();
    expect(requestedPages()).toEqual(['2']);
  });

  it('opens the last page when the address names a page after it', async () => {
    serve({ ...threePages, 9: { ...makePage([], 9, 3), previous_page: 8 } });

    const { router } = renderPage('/decks/d1?page=9');

    expect(await screen.findByText('Third')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks/d1');
    expect(router.state.location.search).toBe('?page=3');
  });

  it('opens page 1 of the deck when the deck has no cards and the address names a later page', async () => {
    serve({ 1: makePage([], 1, 0), 4: makePage([], 4, 0) });

    const { router } = renderPage('/decks/d1?page=4');

    expect(await screen.findByText('This deck has no cards yet.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/decks/d1');
    expect(router.state.location.search).toBe('');
  });

  it('keeps the old page on the screen and the buttons off while the next page loads', async () => {
    serve(threePages);
    renderPage('/decks/d1?page=2');
    await screen.findByText('Second');
    fetchMock.mockReturnValue(new Promise(() => undefined));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });
    expect(screen.getByText('Second')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  });

  it('judges a page after the last one by the newest answer, not by the old page', async () => {
    serve({
      1: makePage([makeCard('First')], 1, 2),
      5: { ...makePage([], 5, 4), previous_page: 4 },
      4: makePage([makeCard('Fourth')], 4, 4),
    });
    const { router } = renderPage();
    await screen.findByText('First');

    // The old page says 2 pages, but the answer for page 5 says 4, because cards were added.
    await act(() => router.navigate('/decks/d1?page=5'));

    expect(await screen.findByText('Fourth')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=4');
  });

  it('shows a message for a deck without cards', async () => {
    serve({ 1: makePage([], 1, 0) });

    renderPage();

    expect(await screen.findByText('This deck has no cards yet.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Cards of the deck' })).not.toBeInTheDocument();
  });

  it('says that the deck was not found when the deck answers 404', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [404, { detail: 'The deck was not found' }],
      '/decks/d1/cards': [404, { detail: 'The deck was not found' }],
    });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Deck not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Decks/ })).toHaveAttribute('href', '/decks');
  });

  it('says that the deck was not found when only the cards answer 404', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': [404, { detail: 'The deck was not found' }],
    });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Deck not found' })).toBeInTheDocument();
  });

  it('says that the deck was not found when only the deck answers 404', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [404, { detail: 'The deck was not found' }],
      '/decks/d1/cards': [200, makePage([makeCard('First')], 1, 1)],
    });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Deck not found' })).toBeInTheDocument();
    expect(screen.queryByText('First')).not.toBeInTheDocument();
  });

  it('shows the error of the cards, and loads them again on the button', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': [400, { detail: 'Bad request' }],
    });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the cards');
    expect(screen.getByRole('alert')).toHaveTextContent('Bad request');
    expect(screen.getByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    serve({ 1: makePage([makeCard('First')], 1, 1) });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the cards under a general title when only the deck cannot be read', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [400, { detail: 'Bad request' }],
      '/decks/d1/cards': [200, makePage([makeCard('First')], 1, 1)],
    });

    renderPage();

    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cards' })).toBeInTheDocument();
  });

  it('keeps the cards of two decks apart in the cache', async () => {
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': [200, makePage([makeCard('Of the first deck')], 1, 1)],
      '/decks/d2': [200, { ...deck, id: 'd2', title: 'Chemistry' }],
      '/decks/d2/cards': [200, makePage([makeCard('Of the second deck')], 1, 1)],
    });
    const { router } = renderPage();
    await screen.findByText('Of the first deck');

    await act(() => router.navigate('/decks/d2'));

    expect(await screen.findByText('Of the second deck')).toBeInTheDocument();
    expect(screen.queryByText('Of the first deck')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chemistry' })).toBeInTheDocument();
  });

  it('creates a card from a later page and shows it on page 1', async () => {
    let created = false;
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': (url, init) => {
        if (init?.method === 'POST') {
          created = true;
          return [201, makeCard('Newest')];
        }
        if (url.searchParams.get('page') === '2') {
          return [200, makePage([makeCard('Second')], 2, 2)];
        }
        return [200, makePage([makeCard(created ? 'Newest' : 'First')], 1, 2)];
      },
    });
    const { router } = renderPage('/decks/d1?page=2');
    await screen.findByText('Second');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New card' }));

    await user.type(screen.getByLabelText('Front'), 'Newest');
    await user.type(screen.getByLabelText('Back'), 'Answer');
    await user.click(screen.getByRole('button', { name: 'Create card' }));

    expect(await screen.findByText('Back of Newest')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('says that the deck was not found when it was deleted before the card was sent', async () => {
    serve({ 1: makePage([makeCard('First')], 1, 1) });
    renderPage();
    await screen.findByText('First');
    respondByPath(fetchMock, {
      '/decks/d1': [404, { detail: 'The deck was not found' }],
      '/decks/d1/cards': [404, { detail: 'The deck was not found' }],
    });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'New card' }));

    await user.type(screen.getByLabelText('Front'), 'cell');
    await user.type(screen.getByLabelText('Back'), 'unit of life');
    await user.click(screen.getByRole('button', { name: 'Create card' }));

    expect(await screen.findByRole('heading', { name: 'Deck not found' })).toBeInTheDocument();
  });

  it('opens the new last page and no dialog after the only card of a page is deleted', async () => {
    let deleted = false;
    respondByPath(fetchMock, {
      '/decks/d1': [200, deck],
      '/decks/d1/cards': (url) => {
        const page = Number(url.searchParams.get('page'));
        if (page === 2) {
          return [200, deleted ? makePage([], 2, 1) : makePage([makeCard('Second')], 2, 2)];
        }
        return [200, makePage([makeCard('First')], 1, deleted ? 1 : 2)];
      },
      '/cards/id-Second': () => {
        deleted = true;
        return [204];
      },
    });
    const { router } = renderPage('/decks/d1?page=2');
    await screen.findByText('Second');
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Actions for Second' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('First')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('links to the review of the deck', async () => {
    serve({ 1: makePage([makeCard('First')], 1, 1) });

    renderPage();

    expect(await screen.findByRole('link', { name: 'Review due cards' })).toHaveAttribute(
      'href',
      '/decks/d1/review',
    );
  });
});
