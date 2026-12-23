import { useEffect, useState } from 'react';

import {
  applyTheme,
  DARK_QUERY,
  readThemeChoice,
  saveThemeChoice,
  type ThemeChoice,
} from './theme';

/**
 * The chosen theme and a function that chooses another one.
 *
 * An effect is needed here, because the theme lives outside React: on the element `<html>` and in
 * the setting of the operating system, which can change while the page is open.
 */
export function useTheme(): [choice: ThemeChoice, choose: (next: ThemeChoice) => void] {
  const [choice, setChoice] = useState(readThemeChoice);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    function update() {
      applyTheme(choice);
    }
    update();
    query.addEventListener('change', update);
    return () => {
      query.removeEventListener('change', update);
    };
  }, [choice]);

  function choose(next: ThemeChoice) {
    saveThemeChoice(next);
    setChoice(next);
  }

  return [choice, choose];
}
