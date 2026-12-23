import { apiRequest } from '../../shared/api/client';
import type { TokenRead, UserRead } from '../auth/types';

export interface NameChange {
  first_name: string;
  last_name: string;
}

export interface EmailChange {
  new_email: string;
  current_password: string;
}

export interface PasswordChange {
  current_password: string;
  new_password: string;
}

/** Change the names. An empty text removes a name. */
export function updateNames(changes: NameChange, token: string | undefined): Promise<UserRead> {
  return apiRequest<UserRead>('/users/me', { method: 'PATCH', json: changes, token });
}

export function changeEmail(change: EmailChange, token: string | undefined): Promise<UserRead> {
  return apiRequest<UserRead>('/users/me/email', { method: 'PUT', json: change, token });
}

/** Change the password. The old tokens stop working, so the answer holds a new one. */
export function changePassword(
  change: PasswordChange,
  token: string | undefined,
): Promise<TokenRead> {
  return apiRequest<TokenRead>('/users/me/password', { method: 'PUT', json: change, token });
}
