import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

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
    render(<CardItem card={card} onEdit={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByText('Front')).toBeInTheDocument();
    expect(screen.getByText('mitochondria')).toBeInTheDocument();
    expect(screen.getByText('Back')).toBeInTheDocument();
    expect(screen.getByText('The part of a cell that makes energy')).toBeInTheDocument();
  });

  it('keeps the line breaks of a side', () => {
    const { container } = render(
      <CardItem card={{ ...card, back: 'one\ntwo' }} onEdit={vi.fn()} onDelete={vi.fn()} />,
    );

    expect(container.querySelector('.card-sides')).toHaveStyle({ whiteSpace: 'pre-line' });
  });

  it('has no Show more when the text fits', () => {
    render(<CardItem card={card} onEdit={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument();
  });

  it('opens and closes a text that does not fit', async () => {
    // The test environment draws nothing, so the height of the text is given by hand.
    const height = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(200);
    render(<CardItem card={card} onEdit={vi.fn()} onDelete={vi.fn()} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Show more of mitochondria' }));

    expect(screen.getByText('mitochondria')).not.toHaveClass('card-side-cut');

    await user.click(screen.getByRole('button', { name: 'Show less of mitochondria' }));

    expect(screen.getByText('mitochondria')).toHaveClass('card-side-cut');
    height.mockRestore();
  });

  it('reports a click on Edit and on Delete', async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(<CardItem card={card} onEdit={onEdit} onDelete={onDelete} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Actions for mitochondria' }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Actions for mitochondria' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
