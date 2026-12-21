import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import type { Page } from '../../shared/api/types';
import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { RequireAuth } from '../auth/RequireAuth';
import { readToken, saveToken } from '../auth/tokenStorage';
import { DecksPage } from './DecksPage';
import type { DeckSummary } from './types';

const routes = [
  { path: '/login', element: <h1>Login stub</h1> },
  { path: '/decks', element: <DecksPage /> },
];

function makeDeck(name: string, overrides: Partial<DeckSummary> = {}): DeckSummary {
  return {
    id: `id-${name}`,
    title: name,
    description: '',
    created_at: '2026-12-20T09:30:00Z',
    card_count: 5,
    due_count: 2,
    ...overrides,
  };
}

/** Build the answer of the backend for one page of a list of `totalPages` pages. */
function makePage(items: DeckSummary[], page: number, totalPages: number): Page<DeckSummary> {
  return {
    items,
    total: items.length * totalPages,
    page,
    page_size: 12,
    total_pages: totalPages,
    next_page: page < totalPages ? page + 1 : null,
    previous_page: page > 1 ? page - 1 : null,
  };
}

/** Three pages with one deck each. */
const threePages: Record<number, Page<DeckSummary>> = {
  1: makePage([makeDeck('First')], 1, 3),
  2: makePage([makeDeck('Second')], 2, 3),
  3: makePage([makeDeck('Third')], 3, 3),
};

describe('DecksPage', () => {
  const fetchMock = mockApi();

  /** Answer the list request by its page number. A page that is not in the table gets a 404. */
  function serve(pages: Record<number, Page<DeckSummary>>) {
    respondByPath(fetchMock, {
      '/summary/decks': (url) => {
        const page = pages[Number(url.searchParams.get('page'))];
        return page === undefined ? [404, { detail: 'No such page' }] : [200, page];
      },
    });
  }

  function requestedPages() {
    return fetchMock.mock.calls.map(([input]) =>
      new URL(typeof input === 'string' ? input : 'http://invalid').searchParams.get('page'),
    );
  }

  function renderPage(path = '/decks') {
    saveToken('tok');
    return renderWithProviders(routes, path, AuthProvider);
  }

  it('shows a spinner and then the decks of the first page, with their numbers', async () => {
    serve({
      1: makePage(
        [makeDeck('Biology', { card_count: 120, due_count: 12 }), makeDeck('Chemistry')],
        1,
        1,
      ),
    });

    renderPage();
    expect(screen.getByText('Loading decks...')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chemistry' })).toBeInTheDocument();
    expect(screen.getByText('120 cards')).toBeInTheDocument();
    expect(screen.getByText('12 due')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('asks for page 1 with the page size and the token', async () => {
    serve({ 1: makePage([makeDeck('Biology')], 1, 1) });

    renderPage();
    await screen.findByRole('heading', { name: 'Biology' });

    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(input).toBe('http://api.test/summary/decks?page=1&page_size=12');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('shows no controls when there is only one page', async () => {
    serve({ 1: makePage([makeDeck('Biology')], 1, 1) });

    renderPage();
    await screen.findByRole('heading', { name: 'Biology' });

    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Page 1 of/)).not.toBeInTheDocument();
  });

  it('shows the position, and disables Previous on the first page', async () => {
    serve(threePages);

    renderPage();
    await screen.findByRole('heading', { name: 'First' });

    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('opens the next page on Next and puts the page in the address', async () => {
    serve(threePages);
    const { router } = renderPage();
    await screen.findByRole('heading', { name: 'First' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('heading', { name: 'Second' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'First' })).not.toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(requestedPages()).toEqual(['1', '2']);
  });

  it('goes back on Previous, and page 1 has no page in its address', async () => {
    serve(threePages);
    const { router } = renderPage('/decks?page=2');
    await screen.findByRole('heading', { name: 'Second' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Previous' }));

    expect(await screen.findByRole('heading', { name: 'First' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('disables Next on the last page', async () => {
    serve(threePages);

    renderPage('/decks?page=3');

    expect(await screen.findByRole('heading', { name: 'Third' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });

  it('opens the page that the address names', async () => {
    serve(threePages);

    renderPage('/decks?page=2');

    expect(await screen.findByRole('heading', { name: 'Second' })).toBeInTheDocument();
    expect(requestedPages()).toEqual(['2']);
  });

  it.each(['abc', '0', '-1', '2.5', ''])('treats ?page=%s as page 1', async (value) => {
    serve(threePages);

    renderPage(`/decks?page=${value}`);

    expect(await screen.findByRole('heading', { name: 'First' })).toBeInTheDocument();
    expect(requestedPages()).toEqual(['1']);
  });

  it('opens the last page when the address names a page after it', async () => {
    serve({
      ...threePages,
      9: { ...makePage([], 9, 3), previous_page: 8 },
    });

    const { router } = renderPage('/decks?page=9');

    expect(await screen.findByRole('heading', { name: 'Third' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=3');
  });

  it('opens page 1 when the list is empty and the address names a later page', async () => {
    serve({ 1: makePage([], 1, 0), 4: makePage([], 4, 0) });

    const { router } = renderPage('/decks?page=4');

    expect(await screen.findByText('You have no decks yet.')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('keeps the old page on the screen while the next page loads', async () => {
    serve(threePages);
    renderPage('/decks?page=2');
    await screen.findByRole('heading', { name: 'Second' });
    fetchMock.mockReturnValue(new Promise(() => undefined));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });
    expect(screen.getByRole('heading', { name: 'Second' })).toBeInTheDocument();
    // The text describes the page that is shown, not the page that is still loading.
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  });

  it('judges a page after the last one by the newest answer, not by the old page', async () => {
    serve({
      1: makePage([makeDeck('First')], 1, 2),
      5: { ...makePage([], 5, 4), previous_page: 4 },
      4: makePage([makeDeck('Fourth')], 4, 4),
    });
    const { router } = renderPage();
    await screen.findByRole('heading', { name: 'First' });

    // The old page says 2 pages, but the answer for page 5 says 4, because decks were added.
    await act(() => router.navigate('/decks?page=5'));

    expect(await screen.findByRole('heading', { name: 'Fourth' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=4');
  });

  it('shows a page that was seen before at once, without a new request', async () => {
    serve(threePages);
    renderPage();
    await screen.findByRole('heading', { name: 'First' });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'Second' });

    await user.click(screen.getByRole('button', { name: 'Previous' }));

    expect(screen.getByRole('heading', { name: 'First' })).toBeInTheDocument();
  });

  it('shows a message for a user without decks', async () => {
    serve({ 1: makePage([], 1, 0) });

    renderPage();

    expect(await screen.findByText('You have no decks yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows the error, and loads the page again on the button', async () => {
    respondByPath(fetchMock, { '/summary/decks': [400, { detail: 'Bad request' }] });
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load your decks');
    expect(screen.getByRole('alert')).toHaveTextContent('Bad request');
    serve({ 1: makePage([makeDeck('Biology')], 1, 1) });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('logs the user out when the list request is refused with 401', async () => {
    // The token was valid a moment ago, so the check of the user passes and only the list fails.
    respondByPath(fetchMock, {
      '/users/me': [200, { id: '1', email: 'a@b.com' }],
      '/summary/decks': [401, { detail: 'The token is invalid or has expired' }],
    });
    saveToken('tok');

    renderWithProviders(
      [
        { path: '/login', element: <h1>Login stub</h1> },
        { element: <RequireAuth />, children: [{ path: '/decks', element: <DecksPage /> }] },
      ],
      '/decks',
      AuthProvider,
    );

    expect(await screen.findByRole('heading', { name: 'Login stub' })).toBeInTheDocument();
    expect(readToken()).toBeNull();
  });

  describe('creating a deck', () => {
    /**
     * A small fake of the backend that remembers decks: POST /decks adds a deck at the start,
     * and GET /summary/decks gives the pages of what it holds, 12 decks on each page.
     */
    function serveDecks(initial: DeckSummary[]) {
      const decks = [...initial];
      respondByPath(fetchMock, {
        '/decks': (_url, init) => {
          const body = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
            title: string;
            description: string;
          };
          const deck = makeDeck(body.title, { description: body.description });
          decks.unshift(deck);
          return [201, deck];
        },
        '/summary/decks': (url) => {
          const page = Number(url.searchParams.get('page'));
          const items = decks.slice((page - 1) * 12, page * 12);
          const totalPages = Math.ceil(decks.length / 12);
          return [200, { ...makePage(items, page, totalPages), total: decks.length }];
        },
      });
    }

    function manyDecks(count: number) {
      return Array.from({ length: count }, (_, index) => makeDeck(`Old ${String(index + 1)}`));
    }

    async function createDeck(title: string) {
      const user = userEvent.setup();
      await user.type(screen.getByLabelText('Title'), title);
      await user.click(screen.getByRole('button', { name: 'Create deck' }));
    }

    it('shows the form, also to a user without decks', async () => {
      serveDecks([]);

      renderPage();

      expect(await screen.findByText('You have no decks yet.')).toBeInTheDocument();
      expect(screen.getByLabelText('Title')).toBeInTheDocument();
    });

    it('shows the new deck first in the list', async () => {
      serveDecks([makeDeck('Old 1'), makeDeck('Old 2')]);
      renderPage();
      await screen.findByRole('heading', { name: 'Old 1' });

      await createDeck('Brand new');

      await waitFor(() => {
        const first = screen.getAllByRole('listitem')[0];
        expect(first).toBeDefined();
        expect(
          within(first as HTMLElement).getByRole('heading', { name: 'Brand new' }),
        ).toBeVisible();
      });
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
      expect(screen.getByLabelText('Title')).toHaveValue('');
    });

    it('goes back to page 1 when the user created the deck on a later page', async () => {
      serveDecks(manyDecks(30));
      const { router } = renderPage('/decks?page=3');
      await screen.findByText('Page 3 of 3');

      await createDeck('Brand new');

      await waitFor(() => {
        expect(router.state.location.search).toBe('');
      });
      expect(await screen.findByRole('heading', { name: 'Brand new' })).toBeInTheDocument();
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    it('keeps the list when the title is already used', async () => {
      respondByPath(fetchMock, {
        '/decks': [409, { detail: 'You already have a deck with this title' }],
        '/summary/decks': [200, makePage([makeDeck('Old 1')], 1, 1)],
      });
      renderPage();
      await screen.findByRole('heading', { name: 'Old 1' });

      await createDeck('Old 1');

      expect(await screen.findByText('You already have a deck with this title')).toBeVisible();
      expect(screen.getByRole('heading', { name: 'Old 1', level: 2 })).toBeInTheDocument();
    });
  });
});
