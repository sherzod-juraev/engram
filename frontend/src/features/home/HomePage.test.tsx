import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  const routes = [{ path: '/', element: <HomePage /> }];

  it('explains the name and the way the application works', () => {
    renderWithProviders(routes, '/', AuthProvider);

    expect(screen.getByRole('heading', { name: 'Remember what you learn.' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What is an engram?' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Memory falls over time/ })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('leads a visitor to the registration', () => {
    renderWithProviders(routes, '/', AuthProvider);

    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
  });

  it('leads a logged-in user to the decks', () => {
    saveToken('tok');

    renderWithProviders(routes, '/', AuthProvider);

    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/decks');
  });
});
