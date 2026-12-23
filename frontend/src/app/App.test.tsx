import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './App';

describe('App', () => {
  it('opens the home page at the address of the browser', async () => {
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Remember what you learn.' }),
    ).toBeInTheDocument();
  });
});
