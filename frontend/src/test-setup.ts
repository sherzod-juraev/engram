import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has neither of these. The application asks for the theme of the system and scrolls a new
// page to the top. A test that cares replaces them with its own.
window.matchMedia = () =>
  ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    // react-bootstrap still uses the older pair.
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;
window.scrollTo = () => {};

// Testing Library cleans up by itself only when Vitest globals are on; they are off here.
afterEach(() => {
  cleanup();
  // A token that one test saves must not reach the next test.
  localStorage.clear();
});
