/**
 * One page of a list that the API serves in pages.
 *
 * It matches the schema Page of the backend. The `next_page` is the number of the page to ask for
 * next, or null when this is the last page.
 */
export interface Page<T> {
  items: T[];
  /** The number of all items over all pages. */
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  next_page: number | null;
  previous_page: number | null;
}
