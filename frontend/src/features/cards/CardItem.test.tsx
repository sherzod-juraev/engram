import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CardItem } from './CardItem';
import type { Card } from './types';

const card: Card = {
  id: 'c1',
  deck_id: 'd1',
  front: 'mitochondria',
  back: 'The part of a cell that makes energy',
  created_at: '2026-12-20T09:30:00Z',
  due: '2026-12-21T09:30:00Z',
  ease_factor: 2.5,
  interval_days: 0,
  repetitions: 0,
};

describe('CardItem', () => {
  it('shows both sides, each with its label', () => {
    render(<CardItem card={card} />);

    expect(screen.getByText('Front')).toBeInTheDocument();
    expect(screen.getByText('mitochondria')).toBeInTheDocument();
    expect(screen.getByText('Back')).toBeInTheDocument();
    expect(screen.getByText('The part of a cell that makes energy')).toBeInTheDocument();
  });

  it('keeps the line breaks of a side', () => {
    const { container } = render(<CardItem card={{ ...card, back: 'one\ntwo' }} />);

    expect(container.querySelector('.card-body')).toHaveStyle({ whiteSpace: 'pre-line' });
  });
});
