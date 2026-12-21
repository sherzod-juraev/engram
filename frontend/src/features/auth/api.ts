import { apiRequest } from '../../shared/api/client';
import type { Credentials, TokenRead, UserRead } from './types';

/** Create an account. The answer holds no token, so the user logs in afterwards. */
export function register({ email, password }: Credentials): Promise<UserRead> {
  return apiRequest<UserRead>('/auth/register', { json: { email, password } });
}

/**
 * Log in and return the access token.
 *
 * The endpoint follows the OAuth2 standard: it reads a form, and the field for the email is
 * named username.
 */
export function login({ email, password }: Credentials): Promise<TokenRead> {
  return apiRequest<TokenRead>('/auth/login', { form: { username: email, password } });
}
