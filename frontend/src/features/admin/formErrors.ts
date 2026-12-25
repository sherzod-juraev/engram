import { ApiError } from '../../shared/api/errors';
import type { AccountCreate } from './types';

export type AccountMessages = Partial<Record<keyof AccountCreate | 'general', string>>;

const FIELDS: readonly (keyof AccountCreate)[] = ['email', 'password', 'first_name', 'last_name'];

/**
 * Decide which message belongs to which place of the form. A taken email (409) belongs to the
 * email, a 422 answer names its fields, and everything else belongs to the whole form.
 */
export function describeAccountError(error: Error | null): AccountMessages {
  if (error === null) return {};
  if (!(error instanceof ApiError)) return { general: 'Something went wrong. Please try again.' };
  if (error.status === 409) return { email: error.message };

  const messages: AccountMessages = {};
  for (const { field, message } of error.fieldErrors) {
    const known = FIELDS.find((name) => name === field);
    if (known !== undefined) messages[known] ??= message;
  }
  return Object.keys(messages).length > 0 ? messages : { general: error.message };
}

export interface BlockMessages {
  reason?: string;
  general?: string;
}

/** A 422 answer about the reason belongs to its field, and everything else to the whole form. */
export function describeBlockError(error: Error | null): BlockMessages {
  if (error === null) return {};
  if (!(error instanceof ApiError)) return { general: 'Something went wrong. Please try again.' };

  const reason = error.fieldErrors.find(({ field }) => field === 'reason');
  return reason !== undefined ? { reason: reason.message } : { general: error.message };
}
