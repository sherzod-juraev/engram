/** One mistake of one field, as the API reports it in a 422 answer. */
export interface FieldError {
  field: string;
  message: string;
}

/**
 * The only error that the API client throws.
 *
 * The status is the HTTP status of the answer, or 0 when the server could not be reached.
 * The screens read these three properties and never the raw body of an answer.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: FieldError[];

  constructor(status: number, message: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toFieldError(item: unknown): FieldError | null {
  if (!isRecord(item) || !Array.isArray(item.loc) || typeof item.msg !== 'string') {
    return null;
  }
  const field: unknown = item.loc.at(-1);
  if (typeof field !== 'string') {
    return null;
  }
  return { field, message: item.msg };
}

/**
 * Build an ApiError from the status and the parsed body of a failed answer.
 *
 * The API sends two shapes. For 401 and 409 the detail is a text. For 422 it is a list
 * whose items name the field in the last part of their loc.
 */
export function apiErrorFromBody(status: number, body: unknown): ApiError {
  const detail = isRecord(body) ? body.detail : undefined;

  if (typeof detail === 'string') {
    return new ApiError(status, detail);
  }
  if (Array.isArray(detail)) {
    const fieldErrors = detail
      .map(toFieldError)
      .filter((item): item is FieldError => item !== null);
    return new ApiError(status, 'The request is not valid', fieldErrors);
  }
  return new ApiError(status, `The request failed with the status ${String(status)}`);
}
