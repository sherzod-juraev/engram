import { apiRequest } from '../../shared/api/client';
import type { Credentials, Registration, TokenRead, UserRead } from './types';

/** Create an account. The answer holds no token, so a log in follows. */
export function register(registration: Registration): Promise<UserRead> {
  return apiRequest<UserRead>('/auth/register', { json: registration });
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
