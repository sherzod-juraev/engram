import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchReviews } from './api';

/**
 * Read one page of the reviews of a card. The history grows with every grade, so a new visit of
 * the page reads it again, which is the default of the query client.
 */
export function useReviewHistory(cardId: string, page: number) {
  const { token } = useAuth();

  return useQuery({
    queryKey: ['reviewHistory', cardId, page],
    queryFn: () => fetchReviews(cardId, page, token ?? undefined),
    placeholderData: keepPreviousData,
    enabled: token !== null && cardId !== '',
  });
}
