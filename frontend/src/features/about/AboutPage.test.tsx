import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import site from '../../shared/content/site.json';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AboutPage } from './AboutPage';

describe('AboutPage', () => {
  const routes = [{ path: '/about', element: <AboutPage /> }];

  it('shows the texts of site.json', () => {
    renderWithProviders(routes, '/about');

    expect(screen.getByRole('heading', { name: 'About' })).toBeInTheDocument();
    expect(screen.getByText(site.about.summary)).toBeInTheDocument();
    for (const paragraph of site.about.paragraphs) {
      expect(screen.getByText(paragraph)).toBeInTheDocument();
    }
  });

  it('links to the university and to the source code', () => {
    renderWithProviders(routes, '/about');

    expect(
      screen.getByRole('link', { name: site.about.education.university.name }),
    ).toHaveAttribute('href', site.about.education.university.url);
    expect(screen.getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute(
      'href',
      site.project.repository,
    );
  });
});
