/**
 * How the application looks: the theme, the accent color and the animations.
 *
 * The values live outside React, in localStorage and in attributes of `<html>` that the style
 * sheet reads. This small store keeps both up to date and tells React when a value changes, so
 * the header and the settings page always show the same choice.
 */

export const THEMES = ['system', 'light', 'dark'] as const;
export const ACCENTS = ['indigo', 'green', 'rose', 'amber'] as const;
export const ANIMATIONS = ['system', 'off'] as const;

export type ThemeChoice = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type AnimationChoice = (typeof ANIMATIONS)[number];

export interface Appearance {
  theme: ThemeChoice;
  accent: Accent;
  animations: AnimationChoice;
}

export const DARK_QUERY = '(prefers-color-scheme: dark)';

const KEYS = {
  theme: 'engram.theme',
  accent: 'engram.accent',
  animations: 'engram.animations',
} as const;

const listeners = new Set<() => void>();

// The last values that were read. It also holds the choice when the storage is not available.
let current: Appearance = { theme: 'system', accent: 'indigo', animations: 'system' };

/** Return the value if it is one of the allowed ones, and the fallback otherwise. */
function oneOf<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.find((item) => item === value) ?? fallback;
}

/**
 * The saved appearance. The same object is returned while nothing changes, which React needs to
 * know that it does not have to draw again.
 */
export function readAppearance(): Appearance {
  let next = current;
  try {
    next = {
      theme: oneOf(THEMES, localStorage.getItem(KEYS.theme), 'system'),
      accent: oneOf(ACCENTS, localStorage.getItem(KEYS.accent), 'indigo'),
      animations: oneOf(ANIMATIONS, localStorage.getItem(KEYS.animations), 'system'),
    };
  } catch {
    // The storage is not available; the choice lasts until the page is reloaded.
  }
  if (
    next.theme !== current.theme ||
    next.accent !== current.accent ||
    next.animations !== current.animations
  ) {
    current = next;
  }
  return current;
}

/** Set the attributes of `<html>` from which the style sheets take the appearance. */
export function applyAppearance({ theme, accent, animations }: Appearance): void {
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia(DARK_QUERY).matches);
  const root = document.documentElement;
  root.setAttribute('data-bs-theme', isDark ? 'dark' : 'light');
  root.setAttribute('data-accent', accent);
  root.setAttribute('data-animations', animations);
}

/** Change some values: save them, apply them and tell the components. */
export function setAppearance(changes: Partial<Appearance>): void {
  const before = readAppearance();
  current = {
    theme: oneOf(THEMES, changes.theme, before.theme),
    accent: oneOf(ACCENTS, changes.accent, before.accent),
    animations: oneOf(ANIMATIONS, changes.animations, before.animations),
  };
  try {
    localStorage.setItem(KEYS.theme, current.theme);
    localStorage.setItem(KEYS.accent, current.accent);
    localStorage.setItem(KEYS.animations, current.animations);
  } catch {
    // See readAppearance.
  }
  applyAppearance(current);
  listeners.forEach((listener) => {
    listener();
  });
}

/** Call the listener after every change, until the returned function is called. */
export function subscribeAppearance(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
