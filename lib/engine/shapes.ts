/**
 * Empty saved-progress shapes. Kept in their own tiny module so the progress store (loaded on every page) does
 * not pull in the Module B/C engines just to create an empty record.
 */
import type { CompanyProgress } from './progress';
import type { PlusProgress } from './plus';

export function emptyCompanyProgress(): CompanyProgress {
  return { awareness: {}, scope: {}, fixes: {}, questionnaire: {}, sheets: {} };
}

export function emptyPlusProgress(): PlusProgress {
  return { c1: {}, judgements: {}, checked: {}, retest: {} };
}
