/**
 * Return the address of the API without a trailing slash.
 *
 * The address comes from the Vite variable VITE_API_URL. The function reads it when it is
 * called and not when the module is loaded, so a missing value stops only the code that needs
 * the API, and the tests can set the value for each test.
 */
export function getApiUrl(): string {
  const url: unknown = import.meta.env.VITE_API_URL;
  if (typeof url !== 'string' || url === '') {
    throw new Error('VITE_API_URL is not set. Add it to frontend/.env.development.');
  }
  return url.replace(/\/+$/, '');
}
