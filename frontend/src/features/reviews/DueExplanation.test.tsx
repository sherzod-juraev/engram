import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondByPath } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { DueExplanation } from './DueExplanation';
import type { Explanation, IntervalRule, Review } from './types';

const routes = [{ path: '/', element: <DueExplanation cardId="c1" /> }];

const PAST = '2020-01-01T09:30:00Z';
const FUTURE = '2099-01-01T09:30:00Z';

const review: Review = {
  id: 'r1',
  grade: 'good',
  reviewed_at: '2026-12-21T09:30:00Z',
  ease_factor_before: 2.6,
  ease_factor_after: 2.6,
  interval_days_before: 6,
  interval_days_after: 16,
  repetitions_before: 2,
  repetitions_after: 3,
  due_before: '2026-12-21T09:30:00Z',
  due_after: FUTURE,
};

describe('DueExplanation', () => {
  const fetchMock = mockApi();

  function renderBlock(explanation: Explanation) {
    respondByPath(fetchMock, { '/cards/c1/explanation': [200, explanation] });
    saveToken('tok');
    return renderWithProviders(routes, '/', AuthProvider);
  }

  it('says that a new card has been due since it was created', async () => {
    renderBlock({ due: PAST, rule: 'new', last_review: null });

    expect(await screen.findByText(/This card is new/)).toBeInTheDocument();
    expect(screen.getByText('It is due now.')).toBeInTheDocument();
  });

  it.each<[IntervalRule, Partial<Review>, string]>([
    [
      'first_pass',
      { interval_days_after: 1, repetitions_after: 1 },
      'first pass in a row, which gives a fixed interval of 1 day.',
    ],
    [
      'second_pass',
      { interval_days_after: 6, repetitions_after: 2 },
      'second pass in a row, which gives a fixed interval of 6 days.',
    ],
    ['multiplied', {}, 'pass number 3 in a row, so the interval grew: 6 days × 2.60 ≈ 16 days.'],
    [
      'lapse',
      { grade: 'again', interval_days_after: 1, repetitions_after: 0 },
      'started again, and the interval went back to 1 day.',
    ],
  ])('explains the rule %s', async (rule, changes, text) => {
    renderBlock({ due: FUTURE, rule, last_review: { ...review, ...changes } });

    expect(await screen.findByText(new RegExp(text.replaceAll('.', '\\.')))).toBeInTheDocument();
    expect(screen.getByText(/It is due on .*2099/)).toBeInTheDocument();
  });

  it('names the grade of the review', async () => {
    renderBlock({ due: FUTURE, rule: 'lapse', last_review: { ...review, grade: 'again' } });

    expect(await screen.findByText(/You graded this card Again on/)).toBeInTheDocument();
  });

  it('offers to retry when the explanation cannot be read', async () => {
    respondByPath(fetchMock, { '/cards/c1/explanation': [500, { detail: 'Broken' }] });
    saveToken('tok');
    renderWithProviders(routes, '/', AuthProvider);
    const retry = await screen.findByRole('button', { name: 'Retry' });

    respondByPath(fetchMock, {
      '/cards/c1/explanation': [200, { due: PAST, rule: 'new', last_review: null }],
    });
    await userEvent.setup().click(retry);

    expect(await screen.findByText(/This card is new/)).toBeInTheDocument();
  });
});
