import { useEffect } from 'react';

import { applyAppearance, DARK_QUERY, setAppearance, type ThemeChoice } from './appearance';
import { useAppearance } from './useAppearance';

/**
 * The chosen theme and a function that chooses another one.
 *
 * An effect is needed here, because the setting of the operating system can change while the page
 * is open, and the theme `system` has to follow it.
 */
export function useTheme(): [choice: ThemeChoice, choose: (next: ThemeChoice) => void] {
  const appearance = useAppearance();

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    function update() {
      applyAppearance(appearance);
    }
    update();
    query.addEventListener('change', update);
    return () => {
      query.removeEventListener('change', update);
    };
  }, [appearance]);

  function choose(theme: ThemeChoice) {
    setAppearance({ theme });
  }

  return [appearance.theme, choose];
}
