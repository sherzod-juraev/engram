import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PageControls } from './PageControls';

const middle: Omit<Parameters<typeof PageControls>[0], 'onGoToPage'> = {
  label: 'Pages of things',
  page: 2,
  totalPages: 3,
  previousPage: 1,
  nextPage: 3,
  isLoading: false,
};

function renderControls(overrides: Partial<typeof middle> = {}) {
  const onGoToPage = vi.fn();
  render(<PageControls {...middle} {...overrides} onGoToPage={onGoToPage} />);
  return onGoToPage;
}

describe('PageControls', () => {
  it('shows nothing for one page', () => {
    renderControls({ page: 1, totalPages: 1, previousPage: null, nextPage: null });

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('shows nothing for no pages', () => {
    renderControls({ page: 1, totalPages: 0, previousPage: null, nextPage: null });

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('names the navigation and shows the position', () => {
    renderControls();

    expect(screen.getByRole('navigation', { name: 'Pages of things' })).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
  });

  it('opens the neighbour pages that the backend named', async () => {
    const onGoToPage = renderControls({ previousPage: 7, nextPage: 9 });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onGoToPage).toHaveBeenLastCalledWith(7);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(onGoToPage).toHaveBeenLastCalledWith(9);
  });

  it('disables Previous on the first page', () => {
    renderControls({ page: 1, previousPage: null });

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('disables Next on the last page', () => {
    renderControls({ page: 3, nextPage: null });

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });

  it('disables both buttons while another page loads', () => {
    renderControls({ isLoading: true });

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
