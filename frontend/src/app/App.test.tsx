import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { App } from './App';

test('shows the name of the application', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: 'engram' })).toBeInTheDocument();
});

test('shows the placeholder button', () => {
  render(<App />);

  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument();
});
