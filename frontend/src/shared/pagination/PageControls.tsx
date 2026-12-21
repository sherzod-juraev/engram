import { Button } from 'react-bootstrap';

interface PageControlsProps {
  /** The name of the list for screen readers, for example "Pages of decks". */
  label: string;
  /** The page that is shown, and the number of all pages, as the backend counted them. */
  page: number;
  totalPages: number;
  /** The neighbour pages, or null when there is no such page. */
  previousPage: number | null;
  nextPage: number | null;
  /** True while another page loads. The buttons wait, so a quick double click cannot skip a page. */
  isLoading: boolean;
  onGoToPage: (page: number) => void;
}

/**
 * The buttons Previous and Next, and the text "Page 2 of 3".
 *
 * The buttons follow `previousPage` and `nextPage` of the backend, so the page never works out
 * a neighbour itself. Nothing is shown when there is only one page.
 */
export function PageControls({
  label,
  page,
  totalPages,
  previousPage,
  nextPage,
  isLoading,
  onGoToPage,
}: PageControlsProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav aria-label={label} className="d-flex align-items-center gap-3 mt-4">
      <Button
        variant="outline-secondary"
        disabled={previousPage === null || isLoading}
        onClick={() => {
          if (previousPage !== null) {
            onGoToPage(previousPage);
          }
        }}
      >
        Previous
      </Button>
      <span>
        Page {page} of {totalPages}
      </span>
      <Button
        variant="outline-secondary"
        disabled={nextPage === null || isLoading}
        onClick={() => {
          if (nextPage !== null) {
            onGoToPage(nextPage);
          }
        }}
      >
        Next
      </Button>
    </nav>
  );
}
