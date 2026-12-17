// League folder artwork: which song covers a Home folder shows, and loading
// them from the existing GET /rounds/{id}/submissions endpoint.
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
// Song.cover_url). Home only ever shows cover images — never submitter names.

import { getSubmissions, type Round } from '../services/api';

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

/* ------------------------------------------------------------------ */
/* Loading (production)                                                */
/* ------------------------------------------------------------------ */

interface RoundCovers {
  status: Round['status'];
  items: { id: string; submittedAt: string; cover: string }[];
}

// Per-round cache for the app session. Keyed by round id and invalidated when
// the round's status changes. Voting/completed submissions are fixed, so
// Home focus/refresh re-renders reuse this instead of refetching.
const roundCache = new Map<string, RoundCovers>();
const inflight = new Map<string, Promise<RoundCovers>>();

/** Rounds whose songs may be shown, most recent first. */
export function eligibleRounds(rounds: readonly Round[]): Round[] {
  return rounds
    .filter((r) => ELIGIBLE.has(r.status as RoundStatus))
    .sort((a, b) => b.round_number - a.round_number);
}

function loadRound(round: Round): Promise<RoundCovers> {
  const cached = roundCache.get(round.id);
  if (cached && cached.status === round.status) return Promise.resolve(cached);
  const key = `${round.id}:${round.status}`;
  const pending = inflight.get(key);
  if (pending) return pending;
  const p = getSubmissions(round.id)
    .then((res) => {
      const entry: RoundCovers = {
        status: round.status,
        items: (res.data ?? [])
          .filter((s) => !!s.song?.cover_url)
          .map((s) => ({ id: s.id, submittedAt: s.submitted_at ?? '', cover: s.song.cover_url })),
      };
      roundCache.set(round.id, entry);
      return entry;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Most rounds read per league when recent rounds have few covers. */
const MAX_ROUNDS_SCANNED = 4;

/**
 * Up to `max` most recent eligible covers for a league, newest round first.
 * Usually one request (the latest voting/completed round); earlier rounds are
 * read only while fewer than `max` covers have been found. A failed round
 * request is skipped rather than failing the whole folder.
 */
export async function loadLeagueArtwork(rounds: readonly Round[], max = 3): Promise<string[]> {
  const candidates: ArtworkCandidate<string>[] = [];
  for (const r of eligibleRounds(rounds).slice(0, MAX_ROUNDS_SCANNED)) {
    const entry = await loadRound(r).catch(() => null);
    if (entry) {
      for (const it of entry.items) {
        candidates.push({
          id: it.id,
          roundNumber: r.round_number,
          roundStatus: r.status as RoundStatus,
          submittedAt: it.submittedAt,
          cover: it.cover,
        });
      }
    }
    if (candidates.length >= max) break;
  }
  return selectFolderArtwork(candidates, max);
}
