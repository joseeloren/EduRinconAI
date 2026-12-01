import reviews from '@/data/legacy-avatar-visual-reviews.json';
/** A visual finding must never be silently transferred to a different candidate. */
export function visualReviewFor(sourceName:string,originalSha256:string,candidateSha256:string|null){
 return reviews.find(r=>r.sourceName===sourceName&&r.originalSha256===originalSha256&&r.candidateSha256===candidateSha256)??null;
}
