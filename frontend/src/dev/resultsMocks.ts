// DEV ONLY — mock round results for the Design Lab's vinyl Results preview.
// Generic mock covers/portraits only (no real album artwork). Nothing here
// touches the API.
import type { VinylResultEntry } from '../components/results/VinylResults';
import { COVERS, MEMBERS } from './designLabMocks';

interface RawResult {
  id: string;
  title: string;
  artist: string;
  user: string;
  points: number;
  rank: number;
  cover: number | null;
  photo: string | number | null | undefined;
  me?: boolean;
  /** Mock: preview unavailable for this song. */
  noPreview?: boolean;
}

export interface ResultsMockSet {
  key: string;
  label: string;
  roundNumber: number;
  theme: string;
  entries: VinylResultEntry[];
  nonSubmitters: { id: string; username: string }[];
  liked: string[];
  noPreview: string[];
}

// Dev-only covers in distinct colours, for the artwork-derived glow.
const ART = {
  orange: require('../../assets/dev/design-lab/art-orange.jpg'),
  blue: require('../../assets/dev/design-lab/art-blue.jpg'),
  green: require('../../assets/dev/design-lab/art-green.jpg'),
  red: require('../../assets/dev/design-lab/art-red.jpg'),
  accent: require('../../assets/dev/design-lab/art-accent.jpg'),
  mono: require('../../assets/dev/design-lab/art-mono.jpg'),
};

const photo = (i: number) => MEMBERS[i % MEMBERS.length].photo ?? null;

/**
 * Same display order and winner designation as the existing Results screen:
 * points desc, then song title A→Z within a tie; rank-1 entries are the
 * winners, labelled 'ROUND WINNER' or 'TIE · N WINNERS'.
 */
function build(raw: RawResult[]): VinylResultEntry[] {
  const sorted = [...raw].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const at = a.title.toLowerCase();
    const bt = b.title.toLowerCase();
    return at < bt ? -1 : at > bt ? 1 : 0;
  });
  const winners = sorted.filter((r) => r.rank === 1).length;
  const label = winners > 1 ? `TIE · ${winners} WINNERS` : 'ROUND WINNER';
  return sorted.map((r) => ({
    id: r.id,
    rank: r.rank,
    points: r.points,
    title: r.title,
    artist: r.artist,
    artwork: r.cover,
    submitter: { id: `u-${r.user}`, username: r.user, photo: r.photo },
    isMe: !!r.me,
    winnerLabel: r.rank === 1 ? label : null,
  }));
}

const COLOURS: RawResult[] = [
  { id: 'c1', title: 'Golden Hour', artist: 'Sunset Club', user: 'kristine', points: 11, rank: 1, cover: ART.orange, photo: photo(0) },
  { id: 'c2', title: 'Low Tide', artist: 'The Blue Rooms', user: 'RayMusic', points: 9, rank: 2, cover: ART.blue, photo: photo(1) },
  { id: 'c3', title: 'Evergreen', artist: 'Moss & Fern', user: 'Nikki', points: 7, rank: 3, cover: ART.green, photo: photo(3) },
  { id: 'c4', title: 'Red Light', artist: 'Signal', user: 'Charlie', points: 6, rank: 4, cover: ART.red, photo: photo(4), me: true },
  { id: 'c5', title: 'Mono (Red Accent)', artist: 'Contrast', user: 'jules', points: 4, rank: 5, cover: ART.accent, photo: photo(5) },
  { id: 'c6', title: 'Greyscale', artist: 'No Colour', user: 'Mo', points: 2, rank: 6, cover: ART.mono, photo: photo(6) },
  { id: 'c7', title: 'No Artwork', artist: 'Unknown', user: 'Priya', points: 1, rank: 7, cover: null, photo: null },
];

const EXAMPLE: RawResult[] = [
  { id: 'e1', title: 'Bye Bye Bye', artist: '*NSYNC', user: 'kristine', points: 9, rank: 1, cover: COVERS[0], photo: photo(0) },
  { id: 'e2', title: 'What Makes You Beautiful', artist: 'One Direction', user: 'RayMusic', points: 7, rank: 2, cover: COVERS[1], photo: photo(1) },
  { id: 'e3', title: 'Super Freak', artist: 'Rick James', user: 'Nikki', points: 5, rank: 3, cover: COVERS[2], photo: photo(3) },
  { id: 'e4', title: 'Beginnings', artist: 'Chicago', user: 'Charlie', points: 3, rank: 4, cover: COVERS[3], photo: photo(4), me: true },
];

const TIE: RawResult[] = [
  { id: 't1', title: 'Bye Bye Bye', artist: '*NSYNC', user: 'kristine', points: 9, rank: 1, cover: COVERS[0], photo: photo(0) },
  { id: 't2', title: 'Super Freak', artist: 'Rick James', user: 'Nikki', points: 9, rank: 1, cover: COVERS[2], photo: photo(3), me: true },
  { id: 't3', title: 'What Makes You Beautiful', artist: 'One Direction', user: 'RayMusic', points: 4, rank: 3, cover: COVERS[1], photo: photo(1) },
  { id: 't4', title: 'Beginnings', artist: 'Chicago', user: 'Charlie', points: 4, rank: 3, cover: COVERS[3], photo: photo(4) },
  { id: 't5', title: 'Dreams', artist: 'Fleetwood Mac', user: 'jules', points: 1, rank: 5, cover: COVERS[4], photo: photo(5) },
];

const EDGE: RawResult[] = [
  {
    id: 'x1',
    title: 'The Ballad of a Song Whose Title Goes On and On (Extended 12" Remix – 2024 Remaster)',
    artist: 'An Orchestra With an Unreasonably Long Name and Several Featured Artists',
    user: 'a_member_with_a_really_long_username_2026',
    points: 12,
    rank: 1,
    cover: COVERS[5],
    photo: photo(6),
  },
  { id: 'x2', title: 'Missing Artwork', artist: 'Unknown Artist', user: 'no_art_here', points: 6, rank: 2, cover: null, photo: photo(7) },
  { id: 'x3', title: 'Missing Avatar', artist: 'Some Band', user: 'Faceless', points: 4, rank: 3, cover: COVERS[2], photo: null, me: true },
  { id: 'x4', title: 'No Preview Available', artist: 'Quiet Act', user: 'Sam', points: 1, rank: 4, cover: COVERS[4], photo: photo(8), noPreview: true },
  { id: 'x5', title: 'Zero Points', artist: 'Nobody Voted', user: 'Lee', points: 0, rank: 5, cover: COVERS[1], photo: photo(9) },
];

const LONG_TEXT: RawResult[] = [
  {
    id: 'lt1',
    title: 'Everything I Ever Wanted to Say But Never Did Because the Moment Kept Passing Me By on the Way Home (Live at the Royal Albert Hall, 1997 Deluxe Anniversary Edition)',
    artist: 'The Extraordinarily Long-Named Philharmonic Orchestra & Choir featuring Several Very Special Guest Vocalists',
    user: 'thisusernamehasnospacesatallanditkeepsgoingandgoing2026',
    points: 10,
    rank: 1,
    cover: COVERS[2],
    photo: photo(2),
  },
  {
    id: 'lt2',
    title: 'Supercalifragilisticexpialidocious_Extended_Instrumental_Version',
    artist: 'Mary-Poppins-Soundtrack-Ensemble-Without-Any-Spaces',
    user: 'Charlie',
    points: 10,
    rank: 1,
    cover: ART.orange,
    photo: null,
    me: true,
  },
  { id: 'lt3', title: 'Short', artist: 'Brief', user: 'Al', points: 0, rank: 3, cover: null, photo: photo(4) },
];

const NAMES = ['kristine', 'RayMusic', 'Nikki', 'Charlie', 'jules', 'Mo', 'Priya', 'Dev', 'Ana', 'Theo', 'Kai', 'Rosa', 'Ben', 'Iris'];
const SONGS: [string, string][] = [
  ['Bye Bye Bye', '*NSYNC'],
  ['What Makes You Beautiful', 'One Direction'],
  ['Super Freak', 'Rick James'],
  ['Beginnings', 'Chicago'],
  ['Dreams', 'Fleetwood Mac'],
  ['Midnight City', 'M83'],
  ['Heroes', 'David Bowie'],
  ['Dancing Queen', 'ABBA'],
  ['Electric Feel', 'MGMT'],
  ['Juice', 'Lizzo'],
  ['Kiss', 'Prince'],
  ['Valerie', 'Amy Winehouse'],
  ['Take On Me', 'a-ha'],
  ['Teardrop', 'Massive Attack'],
];
const LARGE_POINTS = [14, 12, 11, 11, 9, 8, 8, 8, 6, 5, 3, 2, 1, 0];
const LARGE: RawResult[] = SONGS.map(([title, artist], i) => {
  const pts = LARGE_POINTS[i];
  return {
    id: `l${i}`,
    title,
    artist,
    user: NAMES[i],
    points: pts,
    rank: LARGE_POINTS.filter((p) => p > pts).length + 1,
    cover: i === 9 ? null : COVERS[i % COVERS.length],
    photo: i === 6 ? null : photo(i),
    me: i === 7,
  };
});

export const RESULTS_SETS: ResultsMockSet[] = [
  {
    key: 'colours',
    label: 'Colours',
    roundNumber: 2,
    theme: 'Colour your world',
    entries: build(COLOURS),
    nonSubmitters: [{ id: 'ns0', username: 'Jordan' }],
    liked: ['c1', 'c4'],
    noPreview: [],
  },
  {
    key: 'example',
    label: 'Example',
    roundNumber: 1,
    theme: 'Beginnings – before going solo',
    entries: build(EXAMPLE),
    nonSubmitters: [{ id: 'ns1', username: 'Jordan' }],
    liked: ['e1', 'e3'],
    noPreview: [],
  },
  {
    key: 'tie',
    label: 'Tie',
    roundNumber: 3,
    theme: 'Songs that should have been singles',
    entries: build(TIE),
    nonSubmitters: [],
    liked: ['t2'],
    noPreview: [],
  },
  {
    key: 'edge',
    label: 'Edge cases',
    roundNumber: 12,
    theme: 'A very long round theme that keeps going so we can check how the header wraps beside the status pill',
    entries: build(EDGE),
    nonSubmitters: [
      { id: 'ns2', username: 'someone_who_forgot_to_submit_this_week' },
      { id: 'ns3', username: 'Pat' },
    ],
    liked: [],
    noPreview: ['x4'],
  },
  {
    key: 'longtext',
    label: 'Long text',
    roundNumber: 42,
    theme:
      'An extremely long round theme that just keeps going — songs you would play at the end of a very long night when everyone has gone home and only the people who really care about music are left, arguing about the best B-sides',
    entries: build(LONG_TEXT),
    nonSubmitters: [{ id: 'ns9', username: 'anotherusernamewithoutanyspacesthatisreallyquitelong' }],
    liked: ['lt2'],
    noPreview: ['lt1'],
  },
  {
    key: 'large',
    label: 'Large (14)',
    roundNumber: 7,
    theme: 'Anything goes',
    entries: build(LARGE),
    nonSubmitters: [],
    liked: ['l0', 'l4', 'l7'],
    noPreview: [],
  },
];
