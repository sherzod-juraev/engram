import { describe, expect, it, vi } from 'vitest';

import { readAppearance, setAppearance, subscribeAppearance } from './appearance';

describe('appearance', () => {
  it('gives the defaults when nothing usable is saved', () => {
    localStorage.setItem('engram.accent', 'blue');

    expect(readAppearance()).toEqual({ theme: 'system', accent: 'indigo', animations: 'system' });
  });

  it('saves and applies a change and tells the listener', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAppearance(listener);

    setAppearance({ accent: 'rose', animations: 'off' });
    unsubscribe();

    expect(readAppearance()).toEqual({ theme: 'system', accent: 'rose', animations: 'off' });
    expect(document.documentElement).toHaveAttribute('data-accent', 'rose');
    expect(document.documentElement).toHaveAttribute('data-animations', 'off');
    expect(listener).toHaveBeenCalledOnce();
  });
});
