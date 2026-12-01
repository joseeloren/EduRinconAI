import {it,expect} from 'vitest';
import reviews from '@/data/legacy-avatar-visual-reviews.json';
import {visualReviewFor} from './visual-review';
it('solo presenta hallazgos visuales para la pareja exacta de original y candidato inspeccionados',()=>{
 expect(reviews).toHaveLength(12);
 for(const r of reviews){expect(visualReviewFor(r.sourceName,r.originalSha256,r.candidateSha256)?.status).toBe(r.status);expect(visualReviewFor(r.sourceName,r.originalSha256,'0'.repeat(64))).toBeNull();expect(visualReviewFor(r.sourceName,'0'.repeat(64),r.candidateSha256)).toBeNull();expect(visualReviewFor('another.glb',r.originalSha256,r.candidateSha256)).toBeNull();expect(r.evidence).toHaveLength(2);}
});
