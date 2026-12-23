import { apiRequest } from '../../shared/api/client';
import type { Appearance } from '../../shared/theme/appearance';

/** Read the settings of the logged-in user. The backend gives the defaults if none are stored. */
export function fetchSettings(token: string | undefined): Promise<Appearance> {
  return apiRequest<Appearance>('/settings', { token });
}

/** Change some settings. The answer holds all of them. */
export function updateSettings(
  changes: Partial<Appearance>,
  token: string | undefined,
): Promise<Appearance> {
  return apiRequest<Appearance>('/settings', { method: 'PATCH', json: changes, token });
}

/** Set the settings back to the defaults. The answer holds the defaults. */
export function resetSettings(token: string | undefined): Promise<Appearance> {
  return apiRequest<Appearance>('/settings', { method: 'DELETE', token });
}
