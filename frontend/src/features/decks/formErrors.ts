import { ApiError } from '../../shared/api/errors';

/** The messages of the deck form: one for each field, and one for the whole form. */
export interface DeckFormMessages {
  title?: string;
  description?: string;
  general?: string;
}

/**
 * Decide which message belongs to which place of the deck form.
 *
 * - A 409 answer means that the user already has a deck with this title, so it belongs to the
 *   title field.
 * - A 422 answer names the fields that are wrong, for example a title of spaces only.
 * - Everything else (a lost network, a server error) belongs to the form.
 */
export function describeDeckError(error: Error | null): DeckFormMessages {
  if (error === null) {
    return {};
  }
  if (!(error instanceof ApiError)) {
    return { general: 'Something went wrong. Please try again.' };
  }
  if (error.status === 409) {
    return { title: error.message };
  }
  if (error.status === 422) {
    const messages: DeckFormMessages = {};
    for (const { field, message } of error.fieldErrors) {
      if (field === 'title') {
        messages.title ??= message;
      } else if (field === 'description') {
        messages.description ??= message;
      }
    }
    // A field that the form does not know would otherwise leave the user without any message.
    return Object.keys(messages).length > 0 ? messages : { general: error.message };
  }
  return { general: error.message };
}
