import { useSearchParams } from 'react-router';

/** Read the page number from the address. Anything that is not a whole number from 1 is page 1. */
export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/**
 * The number of the page that the address names, and a function that opens another page.
 *
 * The number is in the address (`?page=2`), so a reload, the Back button and a copied link all
 * lead to the same page. Page 1 has no `page` in its address, so the address of page 1 is always
 * the same one. The other parameters of the address, such as a search, are kept.
 */
export function usePageParam(): [page: number, goToPage: (target: number) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));

  function goToPage(target: number) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (target === 1) next.delete('page');
      else next.set('page', String(target));
      return next;
    });
  }

  return [page, goToPage];
}
