import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { ForgettingCurve } from './ForgettingCurve';
import type { Explanation } from './types';

const routes = [{ path: '/', element: <ForgettingCurve cardId="c1" /> }];

const DAY = 24 * 60 * 60 * 1000;

/** A card that was reviewed this many days ago and got an interval of 6 days. */
function reviewed(daysAgo: number): Explanation {
  const moment = new Date(Date.now() - daysAgo * DAY).toISOString();
  return {
    due: moment,
    rule: 'second_pass',
    last_review: {
      id: 'r1',
      grade: 'good',
      reviewed_at: moment,
      ease_factor_before: 2.5,
      ease_factor_after: 2.5,
      interval_days_before: 1,
      interval_days_after: 6,
      repetitions_before: 1,
      repetitions_after: 2,
      due_before: moment,
      due_after: moment,
    },
  };
}

describe('ForgettingCurve', () => {
  const fetchMock = mockApi();

  function renderCurve(explanation: Explanation) {
    respondByPath(fetchMock, { '/cards/c1/explanation': [200, explanation] });
    saveToken('tok');
    return renderWithProviders(routes, '/', AuthProvider);
  }

  it('draws the curve and says the value of today as text', async () => {
    renderCurve(reviewed(6));

    expect(
      await screen.findByRole('img', {
        name: 'Estimated recall over time. Today it is about 90%.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/This is an estimate/)).toBeInTheDocument();
    expect(screen.getByText('12 days later')).toBeInTheDocument();
  });

  it('widens the range for a card that is very late', async () => {
    renderCurve(reviewed(60));

    expect(await screen.findByText('60 days later')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(/about 35%/);
  });

  it('shows nothing for a card without a review', async () => {
    const { container } = renderCurve({
      due: '2027-01-01T00:00:00Z',
      rule: 'new',
      last_review: null,
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(container).toBeEmptyDOMElement();
  });
});
