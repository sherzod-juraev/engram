import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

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

function renderCard(overrides: Partial<DeckSummary> = {}, onEdit = vi.fn(), onDelete = vi.fn()) {
  return render(
    <MemoryRouter>
      <DeckCard deck={{ ...deck, ...overrides }} onEdit={onEdit} onDelete={onDelete} />
    </MemoryRouter>,
  );
}

describe('DeckCard', () => {
  it('shows the title, the description and both numbers', () => {
    renderCard();

    expect(screen.getByRole('heading', { name: 'Biology' })).toBeInTheDocument();
    expect(screen.getByText('Cells and genes')).toBeInTheDocument();
    expect(screen.getByText('120 cards')).toBeInTheDocument();
    expect(screen.getByText('12 due')).toBeInTheDocument();
  });

  it('uses the singular for one card', () => {
    renderCard({ card_count: 1, due_count: 1 });

    expect(screen.getByText('1 card')).toBeInTheDocument();
  });

  it('shows zeros for a deck without cards', () => {
    renderCard({ card_count: 0, due_count: 0 });

    expect(screen.getByText('0 cards')).toBeInTheDocument();
    expect(screen.getByText('0 due')).toBeInTheDocument();
  });

  it('shows no description text when the description is empty', () => {
    const { container } = renderCard({ description: '' });

    expect(container.querySelector('.card-text')).toBeNull();
  });

  it('links the title to the cards of the deck', () => {
    renderCard();

    expect(screen.getByRole('link', { name: 'Biology' })).toHaveAttribute('href', '/decks/1');
  });

  it('names the deck on the button of its menu', () => {
    renderCard();

    expect(screen.getByRole('button', { name: 'Actions for Biology' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('offers View in the menu, with the address of the deck', async () => {
    renderCard();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Actions for Biology' }));

    expect(screen.getByRole('link', { name: 'View' })).toHaveAttribute('href', '/decks/1');
  });

  it('reports a click on Edit and a click on Delete, each to its own handler', async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderCard({}, onEdit, onDelete);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Actions for Biology' }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Actions for Biology' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('links to the review only when a card is due', () => {
    const { unmount } = renderCard();
    expect(screen.getByRole('link', { name: 'Review Biology' })).toHaveAttribute(
      'href',
      '/decks/1/review',
    );
    unmount();

    renderCard({ due_count: 0 });

    expect(screen.queryByRole('link', { name: 'Review Biology' })).not.toBeInTheDocument();
  });
});
