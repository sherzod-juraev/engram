import { ApiError } from '../../shared/api/errors';

/** The messages of the card form: one for each field, and one for the whole form. */
export interface CardFormMessages {
  front?: string;
  back?: string;
  general?: string;
}

/**
 * Decide which message belongs to which place of the card form.
 *
 * - A 422 answer names the fields that are wrong, for example a side of spaces only.
 * - Everything else (a lost network, a server error) belongs to the form.
 */
export function describeCardError(error: Error | null): CardFormMessages {
  if (error === null) {
    return {};
  }
  if (!(error instanceof ApiError)) {
    return { general: 'Something went wrong. Please try again.' };
  }
  if (error.status === 422) {
    const messages: CardFormMessages = {};
    for (const { field, message } of error.fieldErrors) {
      if (field === 'front') {
        messages.front ??= message;
      } else if (field === 'back') {
        messages.back ??= message;
      }
    }
    // A field that the form does not know would otherwise leave the user without any message.
    return Object.keys(messages).length > 0 ? messages : { general: error.message };
  }
  return { general: error.message };
}
