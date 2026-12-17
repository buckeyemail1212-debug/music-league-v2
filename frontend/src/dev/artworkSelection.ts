// Folder artwork selection — DESIGN LAB PROTOTYPE (not used by production).
//
// Rule: show the three most recent *eligible* submissions across the whole
// league history. Artwork persists across rounds; a new eligible submission
// pushes out the oldest displayed one.
//
// Eligibility mirrors the backend's existing visibility rules for
// GET /rounds/{id}/submissions (backend/main.py):
//   - 'submission' phase: other members' songs are hidden (anti-cheat), so
//     NO submission from that round is eligible — not even the viewer's own,
//     so every member sees the same folder and nothing hints at who has
//     submitted.
//   - 'voting': songs are visible anonymously → eligible (cover art carries
//     no submitter identity).
//   - 'completed': fully revealed → eligible.
//   - locked / ready / scheduled / skipped: no visible submissions.
// Field names match src/services/api.ts (Round.status, Submission.submitted_at,
// Song.cover_url) so the Home phase can reuse this shape unchanged.

export type RoundStatus = 'locked' | 'ready' | 'scheduled' | 'submission' | 'voting' | 'completed' | 'skipped';

export interface ArtworkCandidate<Cover> {
  id: string;
  roundNumber: number;
  roundStatus: RoundStatus;
  submittedAt: string; // ISO
  cover: Cover | null | undefined; // song.cover_url in production
}

const ELIGIBLE: ReadonlySet<RoundStatus> = new Set(['voting', 'completed']);

export function isEligible(c: ArtworkCandidate<unknown>): boolean {
  return ELIGIBLE.has(c.roundStatus) && c.cover != null && c.cover !== '';
}

/** Most recent first: by round, then submission time. At most `max`. */
export function selectFolderArtwork<Cover>(candidates: readonly ArtworkCandidate<Cover>[], max = 3): Cover[] {
  return candidates
    .filter(isEligible)
    .sort((a, b) => b.roundNumber - a.roundNumber || b.submittedAt.localeCompare(a.submittedAt))
    .slice(0, max)
    .map((c) => c.cover as Cover);
}
