import { useQuery } from '@tanstack/react-query';

import { fetchLegalDocuments } from './api';

/**
 * Read both documents. One request serves both pages, and the answer is kept for as long as the
 * application is open, because the documents change only with a new release.
 */
export function useLegalDocuments() {
  return useQuery({
    queryKey: ['legal'],
    queryFn: fetchLegalDocuments,
    staleTime: Infinity,
  });
}
