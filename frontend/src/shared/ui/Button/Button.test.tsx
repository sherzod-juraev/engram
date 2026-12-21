import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { Button } from './Button';

test('shows its label', () => {
  render(<Button label="Good" />);

  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument();
});

test('calls onClick once for one click', async () => {
  const onClick = vi.fn();
  render(<Button label="Good" onClick={onClick} />);

  await userEvent.click(screen.getByRole('button', { name: 'Good' }));

  expect(onClick).toHaveBeenCalledTimes(1);
});
