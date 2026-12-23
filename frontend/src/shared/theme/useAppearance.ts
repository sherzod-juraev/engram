import { useSyncExternalStore } from 'react';

import { readAppearance, subscribeAppearance } from './appearance';

/** The current appearance. The component is drawn again when it changes. */
export function useAppearance() {
  return useSyncExternalStore(subscribeAppearance, readAppearance);
}
