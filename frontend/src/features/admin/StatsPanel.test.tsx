import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { StatsPanel } from './StatsPanel';

const STATS = {
  accounts: { total: 1200, blocked: 1, new_7_days: 3, new_30_days: 8 },
  decks: 20,
  cards: 340,
  reviews: { total: 910, last_7_days: 120 },
  active_accounts_7_days: 5,
  reviews_per_day: [
    { date: '2026-12-24', count: 4 },
    { date: '2026-12-25', count: 2 },
  ],
};

describe('StatsPanel', () => {
  const fetchMock = mockApi();

  function renderPanel() {
    saveToken('tok');
    return renderWithProviders([{ path: '/', element: <StatsPanel /> }], '/', AuthProvider);
  }

  it('shows the totals', async () => {
    respondByPath(fetchMock, { '/admin/stats': [200, STATS] });

    renderPanel();

    expect(await screen.findByText('1,200')).toBeInTheDocument();
    expect(screen.getByText('3 new in 7 days, 8 in 30, 1 blocked')).toBeInTheDocument();
    expect(screen.getByText('340')).toBeInTheDocument();
    expect(screen.getByText('120 in 7 days')).toBeInTheDocument();
  });

  it('draws bars against the busiest day and gives the numbers as a table', async () => {
    respondByPath(fetchMock, { '/admin/stats': [200, STATS] });

    renderPanel();

    const table = await screen.findByRole('table', { name: 'Reviews per day' });
    expect(within(table).getByRole('row', { name: '2026-12-25 2' })).toBeInTheDocument();
    const bars = document.querySelectorAll<HTMLElement>('.reviews-chart-bar');
    expect([...bars].map((bar) => bar.style.height)).toEqual(['100%', '50%']);
    expect(screen.getByText('Dec 24')).toBeInTheDocument();
  });

  it('says when there is no review', async () => {
    respondByPath(fetchMock, {
      '/admin/stats': [200, { ...STATS, reviews_per_day: [{ date: '2026-12-25', count: 0 }] }],
    });

    renderPanel();

    expect(await screen.findByText('No reviews in this period.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('offers to reload after a failure', async () => {
    let fails = true;
    respondByPath(fetchMock, {
      '/admin/stats': () => (fails ? [403, { detail: 'Not an admin' }] : [200, STATS]),
    });
    renderPanel();
    const reload = await screen.findByRole('button', { name: 'Reload statistics' });

    fails = false;
    await userEvent.click(reload);

    expect(await screen.findByText('1,200')).toBeInTheDocument();
  });
});
