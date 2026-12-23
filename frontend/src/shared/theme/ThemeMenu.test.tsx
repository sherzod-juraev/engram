import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeMenu } from './ThemeMenu';

/** Replace the setting of the operating system, and let a test change it. */
function fakeSystem(isDark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: isDark,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  };
  vi.spyOn(window, 'matchMedia').mockReturnValue(query as unknown as MediaQueryList);
  return {
    change(nextIsDark: boolean) {
      query.matches = nextIsDark;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

function shownTheme() {
  return document.documentElement.getAttribute('data-bs-theme');
}

async function choose(label: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Theme' }));
  await user.click(screen.getByRole('button', { name: label }));
}

describe('ThemeMenu', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('follows the operating system when nothing is chosen, also when it changes', () => {
    const system = fakeSystem(true);

    render(<ThemeMenu />);
    expect(shownTheme()).toBe('dark');

    act(() => {
      system.change(false);
    });
    expect(shownTheme()).toBe('light');
  });

  it('applies and remembers the chosen theme', async () => {
    fakeSystem(false);
    const { unmount } = render(<ThemeMenu />);

    await choose('Dark');

    expect(shownTheme()).toBe('dark');
    unmount();
    render(<ThemeMenu />);
    expect(shownTheme()).toBe('dark');
  });

  it('keeps the chosen theme when the operating system changes', async () => {
    const system = fakeSystem(false);
    render(<ThemeMenu />);
    await choose('Light');

    act(() => {
      system.change(true);
    });

    expect(shownTheme()).toBe('light');
  });

  it('follows the operating system again after the choice System', async () => {
    fakeSystem(true);
    render(<ThemeMenu />);
    await choose('Light');

    await choose('System');

    expect(shownTheme()).toBe('dark');
  });
});
