import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadValidContent } from '@/lib/content/load';
import { buildContentReview } from '@/lib/content/review';

describe('CONTENT_REVIEW.md', () => {
  it('contains the current text of every scenario (run npm run content:review)', () => {
    const review = fs.readFileSync('CONTENT_REVIEW.md', 'utf8');
    expect(review).toContain(buildContentReview(loadValidContent()));
  });
});
