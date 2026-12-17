import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import FolderGlass, { type FolderGlassProps } from './FolderGlass';
import AvatarStack, { type AvatarStackUser } from './AvatarStack';
import GlassSurface, { type GlassSurfaceProps } from './GlassSurface';
import type { ArtworkSource } from './LayeredArtwork';

// Presentational only: every value arrives pre-computed (labels, rank,
// progress, points). No ranking, scoring or status logic lives here, so the
// Home screen can feed it from its existing calculations unchanged.

export interface LeagueFolderProps {
  name: string;
  /** Existing compact status label, e.g. "Submission open". */
  statusLabel?: string | null;
  /** Current round theme. */
  theme?: string | null;
  /** e.g. "Round 3 of 8". */
  roundLabel?: string | null;
  /** Optional extra line under the round label (e.g. Home's live countdown). */
  detail?: React.ReactNode;
  /** Existing standing line, e.g. "4 pts behind", "Leading", "Waiting to start". */
  standingLabel?: string | null;
  members: readonly AvatarStackUser[];
  memberCount?: number;
  artwork?: readonly (ArtworkSource | null | undefined)[];
  width?: number;
  geometry?: FolderGlassProps['geometry'];
  mode?: FolderGlassProps['mode'];
  animateArtwork?: boolean;
  /** See FolderGlass `artworkLoading`. */
  artworkLoading?: boolean;
  /** Design Lab diagnostics only. */
  debugLayers?: FolderGlassProps['debugLayers'];
  style?: StyleProp<ViewStyle>;
}

const PAD = 16;

export default function LeagueFolder({
  name,
  statusLabel,
  theme,
  roundLabel,
  detail,
  standingLabel,
  members,
  memberCount,
  artwork,
  width,
  geometry,
  mode,
  animateArtwork,
  artworkLoading,
  debugLayers,
  style,
}: LeagueFolderProps) {
  return (
    <FolderGlass
      width={width}
      artwork={artwork}
      geometry={geometry}
      mode={mode}
      animateArtwork={animateArtwork}
      artworkLoading={artworkLoading}
      debugLayers={debugLayers}
      style={style}
    >
      {(L) => (
        <View style={[styles.content, { minHeight: L.front.minHeight }]}>
          {/* Raised upper-left section: status + name, kept left of the slope. */}
          <View style={{ maxWidth: L.front.slopeStart - PAD, minHeight: L.front.tabDrop - PAD + 2 }}>
            {!!statusLabel && (
              <Text style={styles.status} numberOfLines={1}>
                {statusLabel}
              </Text>
            )}
            <Text style={styles.name} numberOfLines={2}>
              {name}
            </Text>
          </View>

          <View style={styles.middle}>
            {!!theme && (
              <Text style={styles.theme} numberOfLines={2}>
                {theme}
              </Text>
            )}
            {!!roundLabel && (
              <Text style={styles.secondary} numberOfLines={1}>
                {roundLabel}
              </Text>
            )}
            {detail}
          </View>

          {/* Bottom row: standing on the left, members bottom-right. A row
              (not absolute positioning) so avatars can never overlap text. */}
          <View style={styles.bottomRow}>
            <Text style={[styles.secondary, styles.standing]} numberOfLines={1}>
              {standingLabel ?? ''}
            </Text>
            {members.length > 0 && (
              <AvatarStack users={members} total={memberCount} size={26} max={4} shadow style={styles.avatars} />
            )}
          </View>
        </View>
      )}
    </FolderGlass>
  );
}

export interface LeagueProgressPillProps {
  /** Existing place label, e.g. "#4" or "1st"; empty when unranked. */
  placeLabel?: string | null;
  /** Existing progress fraction 0–1 (points ÷ leader points). */
  progress: number;
  points: number;
  /** Existing "leading" treatment (green bar, purple place). */
  leading?: boolean;
  width?: number;
  mode?: GlassSurfaceProps['mode'];
  style?: StyleProp<ViewStyle>;
}

// Colours of the existing Home tile progress bar, kept as-is.
const BAR_PURPLE = '#7C5CFF';
const BAR_LEADING = '#10B981';

/** Frosted pill under the folder: place · progress · points. */
export function LeagueProgressPill({
  placeLabel,
  progress,
  points,
  leading = false,
  width,
  mode,
  style,
}: LeagueProgressPillProps) {
  const pct = Math.max(0, Math.min(1, progress));
  const ranked = !!placeLabel;
  return (
    <GlassSurface
      radius={999}
      tint="light"
      shadow="md"
      mode={mode}
      style={[styles.pill, width != null && { width }, style]}
      contentStyle={styles.pillRow}
    >
      <Text style={[styles.place, leading && { color: BAR_PURPLE }, !ranked && styles.muted]} numberOfLines={1}>
        {ranked ? placeLabel : '–'}
      </Text>
      <View style={styles.track}>
        {pct > 0 && (
          <View
            style={[
              styles.fill,
              { width: `${Math.max(4, pct * 100)}%`, backgroundColor: leading ? BAR_LEADING : BAR_PURPLE },
            ]}
          />
        )}
      </View>
      <Text style={[styles.points, points === 0 && styles.muted]} numberOfLines={1}>
        {points}
      </Text>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: PAD,
    paddingTop: PAD - 2,
    paddingBottom: PAD - 2,
  },
  status: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  name: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  middle: {
    marginTop: 6,
    gap: 2,
  },
  theme: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  secondary: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  bottomRow: {
    marginTop: 'auto',
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  standing: {
    flex: 1,
    marginRight: 10,
  },
  avatars: {
    flexShrink: 0,
  },
  pill: {
    alignSelf: 'center',
  },
  pillRow: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 14,
  },
  place: {
    minWidth: 30,
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  points: {
    minWidth: 24,
    textAlign: 'right',
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  muted: {
    color: colors.textTertiary,
  },
});
