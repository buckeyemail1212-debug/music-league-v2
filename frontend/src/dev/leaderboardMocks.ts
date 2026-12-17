// DEV ONLY — mock leaderboards for the Design Lab's Leaderboard preview.
// Generic portraits only; nothing here touches the API or real accounts.
import type { LeaderboardRowData, LeaderboardScope } from '../components/leaderboard/LeaderboardPage';
import { PORTRAITS } from './designLabMocks';

export const MOCK_VIEWER_ID = 'lb-me';

const NAMES = [
  'kristine', 'RayMusic', 'Nikki', 'Charlie', 'jules', 'Mo', 'Priya', 'deandre', 'sam.k', 'Lena',
  'oliver_b', 'Tomás', 'harper', 'Kenji', 'ava.m', 'Rafa', 'zoe', 'Malik', 'Ines', 'theo',
  'Grace', 'beckett', 'Yuki', 'noor', 'Felix', 'Marisol', 'ezra', 'Hana', 'Diego', 'wren',
  'Isaac', 'Leilani', 'Ben', 'Saoirse', 'kofi', 'Mila',
];

const pic = (i: number): number | null => (i % 5 === 3 ? null : PORTRAITS[i % PORTRAITS.length]);

/** Server-style ranks: equal points share a rank, next rank skips (1, 2, 2, 4). */
function rank(rows: { user_id: string; username: string; avatar_url: number | string | null; all_time_points: number }[]): LeaderboardRowData[] {
  const sorted = [...rows].sort((a, b) => b.all_time_points - a.all_time_points || a.username.localeCompare(b.username));
  let last = Number.NaN;
  let r = 0;
  return sorted.map((row, i) => {
    if (row.all_time_points !== last) {
      r = i + 1;
      last = row.all_time_points;
    }
    return { ...row, rank: r };
  });
}

function members(n: number, pts: (i: number) => number, meAt = 3) {
  return Array.from({ length: n }, (_, i) => ({
    user_id: i === meAt ? MOCK_VIEWER_ID : `lb-${i}`,
    username: NAMES[i % NAMES.length] + (i >= NAMES.length ? String(i) : ''),
    avatar_url: pic(i),
    all_time_points: pts(i),
  }));
}

export interface LeaderboardMockSet {
  key: string;
  label: string;
  /** Rows per filter; an empty array shows the existing empty message. */
  scopes: Record<LeaderboardScope, LeaderboardRowData[]>;
}

const pick = (rows: LeaderboardRowData[], idx: number[]) => rank(idx.map((i) => rows[i]).filter(Boolean));

const LONG = rank(members(36, (i) => Math.max(0, 212 - i * 6 - (i % 3))));
const SHORT = rank(members(5, (i) => [48, 41, 33, 20, 12][i]));
const TIES = rank(members(12, (i) => [64, 64, 51, 47, 47, 47, 30, 22, 22, 9, 0, 0][i]));
const EDGE = rank([
  { user_id: 'e1', username: 'thisusernamehasnospacesatallanditkeepsgoing_2026', avatar_url: PORTRAITS[0], all_time_points: 1250 },
  { user_id: 'e2', username: 'Someone With A Really Quite Long Display Name', avatar_url: null, all_time_points: 1250 },
  { user_id: MOCK_VIEWER_ID, username: 'Charlie', avatar_url: PORTRAITS[3], all_time_points: 640.5 },
  { user_id: 'e4', username: 'no_photo', avatar_url: null, all_time_points: 88 },
  { user_id: 'e5', username: 'Al', avatar_url: PORTRAITS[5], all_time_points: 0 },
  { user_id: 'e6', username: 'zero_too', avatar_url: null, all_time_points: 0 },
]);
// 120 members, to show ranks of 100+.
const HUGE = rank(members(120, (i) => Math.max(0, 600 - i * 5)));

export const LEADERBOARD_SETS: LeaderboardMockSet[] = [
  { key: 'long', label: 'Long (36)', scopes: { all: LONG, following: pick(LONG, [0, 2, 3, 7, 11, 19, 30]), friends: pick(LONG, [3, 7, 19]) } },
  { key: 'short', label: 'Short', scopes: { all: SHORT, following: pick(SHORT, [1, 3]), friends: [] } },
  { key: 'ties', label: 'Ties', scopes: { all: TIES, following: pick(TIES, [0, 1, 4, 5, 10, 11]), friends: pick(TIES, [1, 5]) } },
  { key: 'edge', label: 'Edge', scopes: { all: EDGE, following: [], friends: [] } },
  { key: 'huge', label: '100+', scopes: { all: HUGE, following: pick(HUGE, [0, 99, 104, 119]), friends: [] } },
];

/** Existing empty-state wording, unchanged. */
export const EMPTY_TEXT: Record<LeaderboardScope, string> = {
  all: 'No rankings yet',
  following: 'Follow people to see them here',
  friends: 'Friends are people you follow who follow you back',
};
