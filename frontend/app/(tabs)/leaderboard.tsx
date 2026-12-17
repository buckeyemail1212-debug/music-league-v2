import React, { useState, useCallback, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getLeaderboard, LeaderboardEntry } from '../../src/services/api';
import { apiCache } from '../../src/services/apiCache';
import LeaderboardPage, { type LeaderboardScope } from '../../src/components/leaderboard/LeaderboardPage';
import { FLOATING_NAV_CLEARANCE } from './_layout';

type Scope = LeaderboardScope;

const EMPTY_TEXT: Record<Scope, string> = {
  all: 'No rankings yet',
  following: 'Follow people to see them here',
  friends: 'Friends are people you follow who follow you back',
};

export default function LeaderboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const [scope, setScope] = useState<Scope>('all');
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(
    () => apiCache.getStale<LeaderboardEntry[]>(`leaderboard:all:${userId}`) ?? null
  );
  // Scope that the currently displayed `entries` belong to. When the
  // tab is refocused and this still matches the active scope, the
  // existing list stays visible while we refetch in the background —
  // no "Loading…" flash. On scope change or first load it differs,
  // so we blank to the loading state before fetching.
  const loadedScopeRef = useRef<Scope | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const key = `leaderboard:${scope}:${userId}`;
      const cachedForScope = apiCache.getStale<LeaderboardEntry[]>(key);
      if (cachedForScope) setEntries(cachedForScope);
      apiCache
        .swr(
          key,
          () => getLeaderboard(scope).then((r) => r.data.data.entries),
          (data) => {
            if (!cancelled) {
              setEntries(data);
              loadedScopeRef.current = scope;
            }
          },
        )
        .then((data) => {
          if (!cancelled) {
            setEntries(data);
            loadedScopeRef.current = scope;
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEntries([]);
            loadedScopeRef.current = scope;
          }
        });
      return () => {
        cancelled = true;
      };
    }, [scope, userId]),
  );

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const openProfile = useCallback((id: string) => router.push(`/user/${id}` as any), [router]);

  // Editorial tracklist redesign (approved in the Design Lab). The page
  // scrolls under the status-bar blur; the floating tab bar is unchanged.
  return (
    <LeaderboardPage
      entries={entries}
      scope={scope}
      onScopeChange={setScope}
      viewerId={userId}
      emptyText={EMPTY_TEXT[scope]}
      onOpenProfile={openProfile}
      width={width}
      topInset={insets.top}
      bottomClearance={FLOATING_NAV_CLEARANCE}
    />
  );
}
