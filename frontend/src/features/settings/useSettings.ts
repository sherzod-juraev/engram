import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchSettings } from './api';

export const SETTINGS_KEY = 'settings';

/** The settings that the server keeps for the logged-in user. */
export function useSettings() {
  const { token } = useAuth();

  return useQuery({
    queryKey: [SETTINGS_KEY],
    queryFn: () => fetchSettings(token ?? undefined),
    enabled: token !== null,
  });
}
