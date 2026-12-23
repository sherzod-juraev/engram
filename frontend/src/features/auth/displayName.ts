import type { UserRead } from './types';

/** How the application calls the user: by the name, or by the email if there is no name. */
export function displayName(user: UserRead): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return name === '' ? user.email : name;
}
