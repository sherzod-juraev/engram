import { apiRequest } from '../../shared/api/client';
import type { LegalRead } from './types';

/** Read the Terms of Service and the Privacy Policy. No token is needed. */
export function fetchLegalDocuments(): Promise<LegalRead> {
  return apiRequest<LegalRead>('/legal');
}
