// Design Lab mock data. Local assets only — no API, no real users/leagues.
import type { AvatarStackUser } from '../components/ui/AvatarStack';

export const COVERS = [
  require('../../assets/dev/design-lab/cover-1.jpg'),
  require('../../assets/dev/design-lab/cover-2.jpg'),
  require('../../assets/dev/design-lab/cover-3.jpg'),
  require('../../assets/dev/design-lab/cover-4.jpg'),
  require('../../assets/dev/design-lab/cover-5.jpg'),
  require('../../assets/dev/design-lab/cover-6.jpg'),
] as const;

export const BACKDROP = require('../../assets/dev/design-lab/backdrop.jpg');

const PORTRAITS = [
  require('../../assets/dev/design-lab/portrait-1.jpg'),
  require('../../assets/dev/design-lab/portrait-2.jpg'),
  require('../../assets/dev/design-lab/portrait-3.jpg'),
  require('../../assets/dev/design-lab/portrait-4.jpg'),
  require('../../assets/dev/design-lab/portrait-5.jpg'),
  require('../../assets/dev/design-lab/portrait-6.jpg'),
  require('../../assets/dev/design-lab/portrait-7.jpg'),
  require('../../assets/dev/design-lab/portrait-8.jpg'),
  require('../../assets/dev/design-lab/portrait-9.jpg'),
];

// 12 mock members in join order. m3, m8 and m11 have no profile photo, to
// exercise the existing fallback in both the portraits and the avatar stack.
export const MEMBERS: AvatarStackUser[] = [
  { id: 'm1', photo: PORTRAITS[0] },
  { id: 'm2', photo: PORTRAITS[1] },
  { id: 'm3', photo: null },
  { id: 'm4', photo: PORTRAITS[2] },
  { id: 'm5', photo: PORTRAITS[3] },
  { id: 'm6', photo: PORTRAITS[4] },
  { id: 'm7', photo: PORTRAITS[5] },
  { id: 'm8', photo: null },
  { id: 'm9', photo: PORTRAITS[6] },
  { id: 'm10', photo: PORTRAITS[7] },
  { id: 'm11', photo: null },
  { id: 'm12', photo: PORTRAITS[8] },
];

export interface MockLeague {
  key: string;
  caption: string;
  name: string;
  statusLabel: string | null;
  theme: string | null;
  roundLabel: string | null;
  standingLabel: string;
  members: AvatarStackUser[];
  memberCount?: number;
  artwork: number[];
  placeLabel: string;
  progress: number;
  points: number;
  leading?: boolean;
}

export const FOLDER_STATES: MockLeague[] = [
  {
    key: 'zero',
    caption: '0 submissions · 1 member · unranked, 0 pts',
    name: 'Friday Night Vibes',
    statusLabel: 'Starting soon',
    theme: 'Songs that feel like summer',
    roundLabel: 'Round 1 of 8',
    standingLabel: 'Waiting to start',
    members: MEMBERS.slice(0, 1),
    artwork: [],
    placeLabel: '',
    progress: 0,
    points: 0,
  },
  {
    key: 'one',
    caption: '1 submission · 4 members',
    name: 'Indie Heads',
    statusLabel: 'Submission open',
    theme: 'Opening tracks',
    roundLabel: 'Round 2 of 6',
    standingLabel: '3 pts behind',
    members: MEMBERS.slice(0, 4),
    artwork: [COVERS[0]],
    placeLabel: '#2',
    progress: 0.72,
    points: 8,
  },
  {
    key: 'two',
    caption: '2 submissions · 4 members',
    name: 'Road Trip Radio',
    statusLabel: 'Voting open',
    theme: 'Windows down',
    roundLabel: 'Round 4 of 8',
    standingLabel: '6 pts behind',
    members: MEMBERS.slice(1, 5),
    artwork: [COVERS[1], COVERS[4]],
    placeLabel: '#4',
    progress: 0.6,
    points: 9,
  },
  {
    key: 'three',
    caption: '3 submissions · overflow (+N) · leading',
    name: 'The Listening Room',
    statusLabel: 'Voting open',
    theme: 'Covers better than the original',
    roundLabel: 'Round 5 of 10',
    standingLabel: 'Leading',
    members: MEMBERS,
    memberCount: 12,
    artwork: [COVERS[3], COVERS[0], COVERS[2]],
    placeLabel: '1st',
    progress: 1,
    points: 21,
    leading: true,
  },
  {
    key: 'long',
    caption: 'Long name + long theme (truncation)',
    name: 'The Extremely Long League Name For People Who Cannot Stop Talking About Music',
    statusLabel: 'Submission open',
    theme: 'A song you discovered through a movie soundtrack and then played on repeat for an entire month',
    roundLabel: 'Round 7 of 10',
    standingLabel: '14 pts behind',
    members: MEMBERS.slice(0, 6),
    memberCount: 23,
    artwork: [COVERS[5], COVERS[1], COVERS[4]],
    placeLabel: '#9',
    progress: 0.35,
    points: 7,
  },
];
