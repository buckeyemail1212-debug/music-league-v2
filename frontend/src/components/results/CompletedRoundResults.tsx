import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { RoundResult } from '../../services/api';
import { colors } from '../../theme';
import { openInService } from '../../utils/openInService';
import LikeButton from '../LikeButton';
import { PreviewPlayButton } from '../PreviewPlayButton';
import {
  ResultsActions,
  ResultsHeader,
  ResultsNoSubmission,
  VinylResultsList,
  type MusicService,
  type VinylResultEntry,
} from './VinylResults';

type Ranking = RoundResult['rankings'][number];

/**
 * Completed-round results (approved vinyl design) wired to the real data and
 * the existing Like / Play / platform / profile / report / share / expand
 * flows. Rendered by app/round/[id].tsx only when the round is completed and
 * results have loaded (the backend only serves results for completed rounds).
 */
export default function CompletedRoundResults({
  roundNumber,
  theme,
  results,
  viewerId,
  topInset,
  bottomInset,
  refreshing,
  onRefresh,
  onBack,
  onOpenProfile,
  onReport,
  onShare,
  onExpand,
}: {
  roundNumber: number;
  theme?: string | null;
  results: RoundResult;
  viewerId?: string | null;
  topInset: number;
  bottomInset: number;
  refreshing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onOpenProfile: (userId: string) => void;
  onReport: (submissionId: string) => void;
  onShare: () => void;
  onExpand: () => void;
}) {
  const { width } = useWindowDimensions();

  // Every visit starts collapsed: leaving the screen (back, a profile, a tab)
  // collapses all records.
  const [resetToken, setResetToken] = useState(0);
  useFocusEffect(
    useCallback(() => {
      return () => setResetToken((n) => n + 1);
    }, []),
  );

  // Same order as the previous FULL RESULTS list: points, then title. Ranks
  // (and ties) come from the server untouched.
  const { entries, byId } = useMemo(() => {
    const list = [...(results.rankings ?? [])].sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      const at = (a.song?.title || '').toLowerCase();
      const bt = (b.song?.title || '').toLowerCase();
      return at < bt ? -1 : at > bt ? 1 : 0;
    });
    const winnerIds = new Set((results.winners ?? []).map((w) => w.submission_id));
    const n = winnerIds.size;
    const label = results.is_tie && n > 1 ? `TIE · ${n} WINNERS` : 'ROUND WINNER';
    const map = new Map<string, Ranking>();
    const out: VinylResultEntry[] = list.map((r) => {
      map.set(r.submission_id, r);
      return {
        id: r.submission_id,
        rank: r.rank,
        points: r.points,
        title: r.song?.title ?? '',
        artist: r.song?.artist ?? '',
        artwork: r.song?.cover_url || null,
        submitter: { id: r.user_id, username: r.username, photo: r.profile_photo || null },
        isMe: !!viewerId && r.user_id === viewerId,
        winnerLabel: winnerIds.has(r.submission_id) ? label : null,
      };
    });
    return { entries: out, byId: map };
  }, [results, viewerId]);

  const renderLike = useCallback(
    (e: VinylResultEntry) => {
      const r = byId.get(e.id);
      return r ? <LikeButton song={r.song} size={22} /> : null;
    },
    [byId],
  );
  const renderPlay = useCallback(
    (e: VinylResultEntry) => {
      const r = byId.get(e.id);
      return r ? (
        <PreviewPlayButton
          previewUrl={r.song.preview_url}
          deezerId={r.song.deezer_id}
          songId={`result-${r.song.deezer_id}`}
        />
      ) : null;
    },
    [byId],
  );
  const onOpenService = useCallback(
    (e: VinylResultEntry, service: MusicService) => {
      const r = byId.get(e.id);
      if (r) openInService(r.song, service);
    },
    [byId],
  );
  const openProfile = useCallback((e: VinylResultEntry) => onOpenProfile(e.submitter.id), [onOpenProfile]);
  // Existing rule: other people's songs can be reported, not your own.
  const report = useCallback(
    (e: VinylResultEntry) => {
      if (!e.isMe) onReport(e.id);
    },
    [onReport],
  );

  const nonSubmitters = useMemo(
    () => (results.non_submitters ?? []).map((ns) => ({ id: ns.user_id, username: ns.username })),
    [results.non_submitters],
  );

  return (
    <VinylResultsList
      entries={entries}
      width={width}
      topInset={topInset}
      resetToken={resetToken}
      header={<ResultsHeader roundNumber={roundNumber} theme={theme} statusLabel="Completed" onBack={onBack} />}
      renderLike={renderLike}
      renderPlay={renderPlay}
      onOpenService={onOpenService}
      onOpenProfile={openProfile}
      onReport={report}
      contentBottomInset={bottomInset + 16}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} progressViewOffset={topInset} />
      }
      footer={
        <>
          <ResultsNoSubmission members={nonSubmitters} />
          <ResultsActions onShare={onShare} onExpand={onExpand} />
        </>
      }
    />
  );
}
