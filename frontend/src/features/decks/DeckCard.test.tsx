import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DeckCard } from './DeckCard';
import type { DeckSummary } from './types';

const deck: DeckSummary = {
  id: '1',
  title: 'Biology',
  description: 'Cells and genes',
  created_at: '2026-12-20T09:30:00Z',
  card_count: 120,
  due_count: 12,
};

describe('DeckCard', () => {
  it('shows the title, the description and both numbers', () => {
    render(<DeckCard deck={deck} />);

    expect(screen.getByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.getByText('Cells and genes')).toBeInTheDocument();
    expect(screen.getByText('120 cards')).toBeInTheDocument();
    expect(screen.getByText('12 due')).toBeInTheDocument();
  });

  it('uses the singular for one card', () => {
    render(<DeckCard deck={{ ...deck, card_count: 1, due_count: 1 }} />);

    expect(screen.getByText('1 card')).toBeInTheDocument();
  });

  it('shows zeros for a deck without cards', () => {
    render(<DeckCard deck={{ ...deck, card_count: 0, due_count: 0 }} />);

    expect(screen.getByText('0 cards')).toBeInTheDocument();
    expect(screen.getByText('0 due')).toBeInTheDocument();
  });

  it('shows no description text when the description is empty', () => {
    const { container } = render(<DeckCard deck={{ ...deck, description: '' }} />);

    expect(container.querySelector('.card-text')).toBeNull();
  });
});
