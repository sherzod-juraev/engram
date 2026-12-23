import { ApiError } from '../../shared/api/errors';

/**
 * Put the messages of a failed request beside the fields of a form.
 *
 * `fields` are the names that the form shows. A 409 means a taken email, so it belongs to
 * `new_email`. A failure that no field can show becomes the message of the whole form, so the
 * user never stays without one.
 */
export function formMessages<T extends string>(
  error: Error | null,
  fields: readonly T[],
): Partial<Record<T | 'general', string>> {
  const messages: Partial<Record<string, string>> = {};
  if (error === null) {
    return messages;
  }
  if (error instanceof ApiError) {
    const found =
      error.status === 409 ? [{ field: 'new_email', message: error.message }] : error.fieldErrors;
    for (const { field, message } of found) {
      if ((fields as readonly string[]).includes(field)) {
        messages[field] ??= message;
      }
    }
  }
  if (Object.keys(messages).length === 0) {
    messages.general = error.message;
  }
  return messages;
}
