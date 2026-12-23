import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Appearance } from '../../shared/theme/appearance';
import { useAuth } from '../auth/AuthContext';
import { resetSettings, updateSettings } from './api';
import { SETTINGS_KEY } from './useSettings';

/** Either some new values or the wish to have the defaults again. */
export type SettingsChange = Partial<Appearance> | 'reset';

/**
 * Change the settings on the server.
 *
 * The new values are put into the cache before the answer arrives, so the page reacts at once.
 * The requests run one after another (`scope`), so the server receives the choices in the order
 * in which the user made them. After the last one the settings are read again: that confirms a
 * success and takes back the change after a failure.
 */
export function useChangeSettings() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: [SETTINGS_KEY],
    scope: { id: SETTINGS_KEY },
    mutationFn: (change: SettingsChange) =>
      change === 'reset'
        ? resetSettings(token ?? undefined)
        : updateSettings(change, token ?? undefined),
    onMutate: async (change) => {
      // A read that is on its way would bring the old values back.
      await queryClient.cancelQueries({ queryKey: [SETTINGS_KEY] });
      if (change !== 'reset') {
        queryClient.setQueryData<Appearance>([SETTINGS_KEY], (old) => old && { ...old, ...change });
      }
    },
    onSuccess: (settings, change) => {
      // The defaults are known to the server only, so they come from its answer.
      if (change === 'reset') queryClient.setQueryData([SETTINGS_KEY], settings);
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: [SETTINGS_KEY] }) === 1) {
        return queryClient.invalidateQueries({ queryKey: [SETTINGS_KEY] });
      }
      return undefined;
    },
  });
}
