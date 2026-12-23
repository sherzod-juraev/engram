import { ApiError } from '../../shared/api/errors';

/** The messages of a form: one for each field, and one for the whole form. */
export interface FormMessages {
  email?: string;
  password?: string;
  general?: string;
}

/**
 * Decide which message belongs to which place of an auth form.
 *
 * - A 422 answer names the fields that are wrong. The login endpoint calls the email field
 *   username, so both names belong to the email field.
 * - A 409 answer means that the email is taken, so it belongs to the email field.
 * - Everything else (a wrong password, a network failure, a server error) belongs to the form.
 */
export function describeError(error: Error | null): FormMessages {
  if (error === null) {
    return {};
  }
  if (!(error instanceof ApiError)) {
    return { general: 'Something went wrong. Please try again.' };
  }
  if (error.status === 409) {
    return { email: error.message };
  }
  if (error.status === 422) {
    const messages: FormMessages = {};
    for (const { field, message } of error.fieldErrors) {
      if (field === 'email' || field === 'username') {
        messages.email ??= message;
      } else if (field === 'password') {
        messages.password ??= message;
      } else if (field === 'terms_version') {
        // The checkbox has no place for a message, so it goes above the form.
        messages.general ??= message;
      }
    }
    // A field that the form does not know would otherwise leave the user without any message.
    return Object.keys(messages).length > 0 ? messages : { general: error.message };
  }
  return { general: error.message };
}
