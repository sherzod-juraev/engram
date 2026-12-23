import { useEffect } from 'react';

import { setAppearance } from '../../shared/theme/appearance';
import { useAuth } from '../auth/AuthContext';
import { useSettings } from './useSettings';

/**
 * Keep the appearance of the browser equal to the settings of the account. It draws nothing.
 *
 * Effects are needed, because the appearance lives outside React. Without a login the accent
 * color and the animations are the usual ones, so the next person on this browser does not see
 * the choices of the last user. The theme stays, because a visitor can choose it too.
 */
export function SettingsSync() {
  const { token } = useAuth();
  const { data } = useSettings();

  useEffect(() => {
    if (data !== undefined) setAppearance(data);
  }, [data]);

  useEffect(() => {
    if (token === null) setAppearance({ accent: 'indigo', animations: 'system' });
  }, [token]);

  return null;
}
