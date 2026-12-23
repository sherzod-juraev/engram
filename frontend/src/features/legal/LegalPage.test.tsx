import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { mockApi, respondWith } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { LegalPage } from './LegalPage';
import type { LegalRead } from './types';

const DOCUMENTS: LegalRead = {
  version: '2026-01-31',
  terms: {
    title: 'Terms of Service',
    sections: [{ heading: 'No warranty', paragraphs: ['First.', 'Second.'] }],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [{ heading: 'What is stored', paragraphs: ['Your email.'] }],
  },
};

describe('LegalPage', () => {
  const fetchMock = mockApi();
  const routes = [
    { path: '/terms', element: <LegalPage kind="terms" /> },
    { path: '/privacy', element: <LegalPage kind="privacy" /> },
  ];

  it('shows the terms with the version and every paragraph', async () => {
    respondWith(fetchMock, 200, DOCUMENTS);

    renderWithProviders(routes, '/terms', AuthProvider);

    expect(await screen.findByRole('heading', { name: 'No warranty' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Terms of Service');
    expect(screen.getByText('2026-01-31')).toHaveAttribute('dateTime', '2026-01-31');
    expect(screen.getByText('Second.')).toBeInTheDocument();
    expect(screen.queryByText('Your email.')).not.toBeInTheDocument();
  });

  it('shows the privacy policy at its own address', async () => {
    respondWith(fetchMock, 200, DOCUMENTS);

    renderWithProviders(routes, '/privacy', AuthProvider);

    expect(await screen.findByText('Your email.')).toBeInTheDocument();
    expect(screen.queryByText('First.')).not.toBeInTheDocument();
  });

  it('loads the document again after an error', async () => {
    respondWith(fetchMock, 400, { detail: 'Bad' });
    renderWithProviders(routes, '/terms', AuthProvider);
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the document');

    respondWith(fetchMock, 200, DOCUMENTS);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('First.')).toBeInTheDocument();
  });
});
