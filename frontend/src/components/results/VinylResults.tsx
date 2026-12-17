import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewProps,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  Extrapolation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Ionicons, FontAwesome } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { haptic } from '../../utils/haptics';
import { getOrdinalSuffix } from '../../utils/ordinal';
import GlassSurface from '../ui/GlassSurface';
import TopSafeAreaBlur from '../ui/TopSafeAreaBlur';
import VinylRecord, { vinylGlowPad, VINYL_DEFAULTS, type VinylTuning } from '../ui/VinylRecord';

// Presentational only. Ranking, points, winners, "YOU", likes, playback and
// platform links all arrive from the caller (the Results screen's existing
// logic in production; mocks in the Design Lab). Nothing here fetches data.

export type MusicService = 'spotify' | 'apple' | 'youtube';

export interface VinylResultEntry {
  /** Stable key: the submission id. */
  id: string;
  rank: number;
  points: number;
  title: string;
  artist: string;
  artwork?: string | number | null;
  submitter: { id: string; username: string; photo?: string | number | null };
  isMe: boolean;
  /**
   * Set for winners (rank 1): the existing designation ('ROUND WINNER' or
   * 'TIE · N WINNERS'). Used only to mark winners and ties — rendered as
   * "1st 🎉" / "Tied for 1st", never as a badge.
   */
  winnerLabel?: string | null;
}

export interface VinylLayoutTuning extends VinylTuning {
  /** Smallest collapsed record diameter, × screen width. */
  minSize: number;
  /** Largest non-winner collapsed diameter, × screen width. */
  maxSize: number;
  /** Winner diameter, × screen width (always the largest). */
  winnerSize: number;
  /** Least / most of a record's diameter allowed past the screen edge. */
  offMin: number;
  offMax: number;
  /** Base vertical gap between collapsed records, in points. */
  spacing: number;
  /** Expanded record diameter, × screen width — the same for every record. */
  expandedSize: number;
  /** Animation time multiplier (1 = default). */
  animSlowdown: number;
  /** Status-bar blur strength, fade length (pt), white wash (0–1) and where it ends (× safe area). */
  blurIntensity: number;
  blurFade: number;
  blurWhite: number;
  blurExtent: number;
  /** Minimum clear space between a record's visible glow and its rank text (pt). */
  textGap: number;
}

export const VINYL_LAYOUT_DEFAULTS: VinylLayoutTuning = {
  ...VINYL_DEFAULTS,
  minSize: 0.4,
  maxSize: 0.72,
  winnerSize: 0.74,
  offMin: 0.02,
  offMax: 0.48,
  spacing: 16,
  expandedSize: 0.36,
  animSlowdown: 1,
  blurIntensity: 10,
  blurFade: 14,
  blurWhite: 0.3,
  blurExtent: 0.84,
  textGap: 18,
};

/**
 * Deterministic collapsed compositions. Non-winners cycle through seven
 * silhouettes: half-visible giants, two-thirds-visible records, small almost
 * whole ones — with different vertical air and rank heights. Seven is odd
 * and sides alternate, so a side+silhouette pair only repeats every 14.
 * `crop` maps into offMin–offMax (0.48 ≈ half the record off-screen).
 */
const VARIANTS: readonly { size: number; crop: number; gap: number; align: 'start' | 'center' | 'end' }[] = [
  { size: 0.3, crop: 1.0, gap: 6, align: 'center' }, // medium, about half visible
  { size: 0.05, crop: 0.05, gap: 26, align: 'start' }, // small, almost whole
  { size: 1.0, crop: 0.7, gap: 2, align: 'end' }, // large, ~two-thirds visible
  { size: 0.5, crop: 0.3, gap: 18, align: 'center' }, // mid, mostly visible
  { size: 0.85, crop: 0.96, gap: 10, align: 'start' }, // large, about half visible
  { size: 0.15, crop: 0.0, gap: 30, align: 'end' }, // small, whole
  { size: 0.7, crop: 0.6, gap: 4, align: 'center' }, // large-ish, ~70% visible
];
const WINNER_CROP = 0.2;

export interface VinylResultSlots {
  /** The existing like button for this song. */
  renderLike: (e: VinylResultEntry) => React.ReactNode;
  /** The existing play/pause button for this song. */
  renderPlay: (e: VinylResultEntry) => React.ReactNode;
  /** Existing music platform handler. */
  onOpenService: (e: VinylResultEntry, service: MusicService) => void;
  /** Existing member profile navigation. */
  onOpenProfile?: (e: VinylResultEntry) => void;
  /** Existing report flow (long press). Omit for the viewer's own song. */
  onReport?: (e: VinylResultEntry) => void;
}

const GUTTER = 16;
const PAD_V = 14;
const INFO_GAP = 14;
const MIN_SIDE_INFO = 172; // narrower than this → info drops below the record
const DURATION = 340; // ms at animSlowdown 1 (motion.duration.base is 240)

/** Space after a winner's rank for its 🎉 (pt). */
const EMOJI_SPACE = 38;

/** Rank/points column width the composition must leave free (pt). */
const RANK_COL = { winner: 120, other: 100 };

export function collapsedComposition(index: number, isWinner: boolean, W: number, t: VinylLayoutTuning) {
  const left = index % 2 === 0;
  let D: number;
  let off: number;
  let gap: number;
  let align: 'start' | 'center' | 'end';
  if (isWinner) {
    D = Math.round(W * t.winnerSize);
    off = WINNER_CROP;
    gap = 12;
    align = 'center';
  } else {
    const v = VARIANTS[(index + VARIANTS.length - 1) % VARIANTS.length];
    D = Math.round(W * (t.minSize + (t.maxSize - t.minSize) * v.size));
    off = t.offMin + (t.offMax - t.offMin) * v.crop;
    gap = v.gap;
    align = v.align;
  }
  // Keep the rank column clear of the *visible glow*: if the record plus
  // glow leaves too little room, slide the record further off-screen
  // (never shrink the typography). Never more than half off-screen.
  const pad = vinylGlowPad(D, t.glowSpread);
  const need = isWinner ? RANK_COL.winner : RANK_COL.other;
  const avail = W - D * (1 - off) - pad - t.textGap - GUTTER;
  if (avail < need) off = Math.min(0.5, off + (need - avail) / D);
  const textLeft = D * (1 - off) + pad + t.textGap; // from the record's screen edge
  return { D, off, gap, align, left, textLeft };
}

/* ------------------------------------------------------------------ */
/* Header (completed rounds)                                            */
/* ------------------------------------------------------------------ */

/**
 * Round header for completed rounds. Part of the scrolling page (not sticky):
 * it scrolls away with the records; only the status-bar blur stays put.
 */
export function ResultsHeader({
  roundNumber,
  theme,
  statusLabel,
  onBack,
}: {
  roundNumber: number;
  theme?: string | null;
  /** Existing status, shown uppercase (e.g. COMPLETED). */
  statusLabel: string;
  onBack: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        hitSlop={10}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
      </Pressable>
      <View style={styles.headerText}>
        <Text style={styles.roundTitle} accessibilityRole="header">
          Round {roundNumber}
        </Text>
        {!!theme && (
          <Text style={styles.roundTheme}>
            {theme}
          </Text>
        )}
      </View>
      <GlassSurface radius={999} tint="light" shadow="sm" style={styles.statusPill} contentStyle={styles.statusPillInner}>
        <Text style={styles.statusText} maxFontSizeMultiplier={1.3}>
          {statusLabel.toUpperCase()}
        </Text>
      </GlassSurface>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* One result                                                           */
/* ------------------------------------------------------------------ */

interface RowProps extends VinylResultSlots {
  entry: VinylResultEntry;
  index: number;
  width: number;
  tuning: VinylLayoutTuning;
  expanded: boolean;
  onToggle: (id: string) => void;
  glowSource: 'artwork' | 'brand';
}

const VinylResultRow = memo(function VinylResultRow({
  entry,
  index,
  width: W,
  tuning: t,
  expanded,
  onToggle,
  glowSource,
  renderLike,
  renderPlay,
  onOpenService,
  onOpenProfile,
  onReport,
}: RowProps) {
  const reduceMotion = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const isWinner = !!entry.winnerLabel;
  const isTie = !!entry.winnerLabel && entry.winnerLabel.startsWith('TIE');

  // Collapsed geometry: this record's own deterministic composition.
  const comp = collapsedComposition(index, isWinner, W, t);
  const { D, left } = comp;
  const pad = vinylGlowPad(D, t.glowSpread);
  const box = D + pad * 2;
  const off = D * comp.off;
  // Collapsed rank text sits clear of the glow; its height can grow with
  // accessibility text sizes, and the row grows with it.
  const collapsedTextW = Math.max(80, W - comp.textLeft - GUTTER);
  const [textH, setTextH] = useState(0);
  const Hc = Math.max(D + t.spacing + comp.gap, textH + t.spacing + 16);
  const cxC = left ? D / 2 - off : W - D / 2 + off;
  const cyC = Hc / 2;
  const textInset = D * 0.16;

  // Expanded geometry: one consistent size and layout for every record.
  const De = Math.round(W * t.expandedSize);
  const s = De / D;
  const sideInfoW = W - GUTTER * 2 - De - INFO_GAP;
  // Details drop below the record on narrow screens or large text sizes.
  const stacked = sideInfoW < MIN_SIDE_INFO * Math.max(1, fontScale) || fontScale > 1.35;
  const infoW = stacked ? W - GUTTER * 2 : sideInfoW;
  const cxE = left ? GUTTER + De / 2 : W - GUTTER - De / 2;
  const cyE = PAD_V + De / 2;
  const [infoH, setInfoH] = useState(Math.round(De));
  const infoTop = stacked ? PAD_V + De + 12 : PAD_V + Math.max(0, (De - infoH) / 2);
  const infoLeft = stacked ? GUTTER : left ? GUTTER + De + INFO_GAP : GUTTER;
  const He = stacked ? PAD_V + De + 12 + infoH + PAD_V : PAD_V + Math.max(De, infoH) + PAD_V;

  const p = useSharedValue(expanded ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(expanded ? 1 : 0, {
      duration: reduceMotion ? 0 : DURATION * t.animSlowdown,
      easing: Easing.out(Easing.cubic),
    });
  }, [expanded, reduceMotion, t.animSlowdown, p]);

  const rowStyle = useAnimatedStyle(() => ({ height: Hc + (He - Hc) * p.value }));
  const recordStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: (cxE - cxC) * p.value },
      { translateY: (cyE - cyC) * p.value },
      { scale: 1 + (s - 1) * p.value },
    ],
  }));
  const collapsedTextStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
  }));
  const infoStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.4, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateX: interpolate(p.value, [0, 1], [left ? -10 : 10, 0]) }],
  }));

  const toggle = useCallback(() => {
    haptic('tap');
    onToggle(entry.id);
  }, [entry.id, onToggle]);

  const ordinal = getOrdinalSuffix(entry.rank);
  const a11y = `${isTie ? `Tied for ${ordinal}` : `${ordinal} place`}${isWinner ? ', winner' : ''}, ${entry.title} by ${
    entry.artist
  }, ${entry.points} points`;

  return (
    <Animated.View style={[{ width: W }, rowStyle]}>
      {/* The record: the whole visible disc is the expand/collapse target. */}
      <Animated.View
        style={[styles.record, { left: cxC - box / 2, top: cyC - box / 2, width: box, height: box }, recordStyle]}
        pointerEvents="box-none"
      >
        <VinylRecord
          size={D}
          artwork={entry.artwork}
          labelRatio={t.labelRatio}
          glowOpacity={t.glowOpacity}
          glowSpread={t.glowSpread}
          grooves={t.grooves}
          glowSource={glowSource}
        />
        <Pressable
          onPress={toggle}
          onLongPress={onReport ? () => onReport(entry) : undefined}
          delayLongPress={400}
          style={{ position: 'absolute', left: pad, top: pad, width: D, height: D, borderRadius: D / 2 }}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          accessibilityHint={expanded ? 'Hides song details' : 'Shows song details'}
          accessibilityState={{ expanded }}
        />
      </Animated.View>
      {/* Collapsed: rank + points on the free side of the record. */}
      <Animated.View
        style={[
          styles.collapsedText,
          {
            width: collapsedTextW,
            height: Hc,
            [left ? 'left' : 'right']: comp.textLeft,
            alignItems: left ? 'flex-start' : 'flex-end',
            justifyContent: comp.align === 'start' ? 'flex-start' : comp.align === 'end' ? 'flex-end' : 'center',
            paddingTop: comp.align === 'start' ? textInset : 0,
            paddingBottom: comp.align === 'end' ? textInset : 0,
          },
          collapsedTextStyle,
        ]}
        pointerEvents={expanded ? 'none' : 'box-none'}
        accessibilityElementsHidden={expanded}
        importantForAccessibility={expanded ? 'no-hide-descendants' : 'auto'}
      >
        <Pressable
          onPress={toggle}
          accessible={false}
          onLayout={(e: LayoutChangeEvent) => setTextH(Math.ceil(e.nativeEvent.layout.height))}
          // Room for the 🎉 that hangs after the rank, so points stay aligned
          // under the rank itself on either side.
          style={{ alignItems: left ? 'flex-start' : 'flex-end', paddingRight: isWinner && !left ? EMOJI_SPACE : 0 }}
        >
          <View>
            <Text style={[styles.rankBig, isWinner && styles.rankBigWinner, { textAlign: left ? 'left' : 'right' }]}>
              {ordinal}
            </Text>
            {isWinner && (
              <Text style={styles.rankEmoji} accessible={false}>
                🎉
              </Text>
            )}
          </View>
          <Text style={[styles.pointsSmall, { textAlign: left ? 'left' : 'right' }]}>
            {entry.points} {entry.points === 1 ? 'pt' : 'pts'}
          </Text>
          {isTie && <Text style={[styles.tieNote, { textAlign: left ? 'left' : 'right' }]}>Tied for {ordinal}</Text>}
          {entry.isMe && <Text style={styles.youTag}>YOU</Text>}
        </Pressable>
      </Animated.View>

      {/* Expanded: song information beside (or under) the record. */}
      <Animated.View
        style={[styles.info, { left: infoLeft, top: infoTop, width: infoW }, infoStyle]}
        pointerEvents={expanded ? 'box-none' : 'none'}
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
      >
        <View onLayout={(e: LayoutChangeEvent) => setInfoH(Math.ceil(e.nativeEvent.layout.height))}>
          <Text style={styles.place}>
            {isTie ? `Tied for ${ordinal}` : `${ordinal} place`}
            {isWinner && <Text style={styles.placeEmoji}> 🎉</Text>}
          </Text>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.artist}>{entry.artist}</Text>

          <Text style={styles.caption}>SUBMITTED BY</Text>
          <Pressable
            onPress={onOpenProfile ? () => onOpenProfile(entry) : undefined}
            disabled={!onOpenProfile}
            style={styles.submitter}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Submitted by ${entry.submitter.username}${entry.isMe ? ', you' : ''}. Open profile`}
          >
            <View style={styles.avatar}>
              {entry.submitter.photo != null && entry.submitter.photo !== '' ? (
                <Image
                  source={typeof entry.submitter.photo === 'number' ? entry.submitter.photo : { uri: entry.submitter.photo }}
                  style={styles.avatarImg}
                  cachePolicy="memory-disk"
                />
              ) : (
                <Ionicons name="person" size={13} color={colors.textTertiary} />
              )}
            </View>
            <Text style={styles.username}>
              {entry.submitter.username}
            </Text>
            {entry.isMe && <Text style={styles.youTagInline}>YOU</Text>}
          </Pressable>

          <View style={styles.pointsRow}>
            <Text style={styles.points}>
              {entry.points}
            </Text>
            <Text style={styles.pointsUnit}>{entry.points === 1 ? 'PT' : 'PTS'}</Text>
            <View style={styles.flex} />
            {renderLike(entry)}
            {renderPlay(entry)}
          </View>

          <View style={styles.platforms}>
            <PlatformButton service="spotify" onPress={() => onOpenService(entry, 'spotify')} />
            <PlatformButton service="apple" onPress={() => onOpenService(entry, 'apple')} />
            <PlatformButton service="youtube" onPress={() => onOpenService(entry, 'youtube')} />
          </View>
        </View>
      </Animated.View>

    </Animated.View>
  );
});

const SERVICE: Record<MusicService, { color: string; label: string; icon: React.ReactNode }> = {
  spotify: { color: colors.spotify, label: 'Open in Spotify', icon: <FontAwesome name="spotify" size={17} color={colors.onAccent} /> },
  apple: { color: colors.appleMusic, label: 'Open in Apple Music', icon: <Ionicons name="logo-apple" size={17} color={colors.onAccent} /> },
  youtube: { color: colors.explicitRed, label: 'Open in YouTube', icon: <Ionicons name="logo-youtube" size={17} color={colors.onAccent} /> },
};

/** Existing platform buttons (same icons and brand colours), at a full touch size. */
function PlatformButton({ service, onPress }: { service: MusicService; onPress: () => void }) {
  const s = SERVICE[service];
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.platformBtn, { backgroundColor: s.color, opacity: pressed ? 0.75 : 1 }]}
      accessibilityRole="link"
      accessibilityLabel={s.label}
    >
      {s.icon}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* List                                                                 */
/* ------------------------------------------------------------------ */

export interface VinylResultsListProps extends VinylResultSlots {
  /** Already in final display order (first place first). */
  entries: readonly VinylResultEntry[];
  /** Composition width (the screen width in production). */
  width: number;
  tuning?: Partial<VinylLayoutTuning>;
  /** Glow colour source for every record. Default 'artwork'. */
  glowSource?: 'artwork' | 'brand';
  /** Page header (ResultsHeader); scrolls with the content. */
  header?: React.ReactNode;
  /** Safe-area top inset: content starts below it and scrolls under the status-bar blur. */
  topInset?: number;
  /** Change to collapse every record (e.g. when the screen loses focus). */
  resetToken?: number;
  footer?: React.ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  contentBottomInset?: number;
}

/**
 * The scrolling vinyl composition. Any number of records can be open at
 * once; tapping a record toggles only that record. Expansion is local UI
 * state: it resets whenever this component mounts (leaving and returning
 * to the screen starts with everything collapsed; `resetToken` collapses
 * everything without remounting). Expanding grows a row
 * downward, so the tapped record never moves under the user's finger.
 */
export function VinylResultsList({
  entries,
  width,
  tuning,
  glowSource = 'artwork',
  header,
  topInset = 0,
  resetToken,
  footer,
  refreshControl,
  contentBottomInset = 0,
  ...slots
}: VinylResultsListProps) {
  const t: VinylLayoutTuning = { ...VINYL_LAYOUT_DEFAULTS, ...tuning };
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  // Leaving the screen (including to a profile) collapses everything.
  useEffect(() => {
    if (resetToken !== undefined) setExpanded(new Set());
  }, [resetToken]);

  const onToggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Some air between the header and the first record so its glow has room
  // to fade (the header has no background, so nothing cuts the glow off).
  const first = entries[0];
  const firstD = first ? collapsedComposition(0, !!first.winnerLabel, width, t).D : 0;
  const firstAir = Math.round(vinylGlowPad(firstD, t.glowSpread) * 0.5);

  return (
    <View style={styles.scroll}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingTop: topInset, paddingBottom: contentBottomInset }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {header}
        <View style={{ paddingTop: firstAir }}>
          {entries.map((e, i) => (
            <VinylResultRow
              key={e.id}
              entry={e}
              index={i}
              width={width}
              tuning={t}
              expanded={expanded.has(e.id)}
              onToggle={onToggle}
              glowSource={glowSource}
              {...slots}
            />
          ))}
        </View>
        {footer}
      </ScrollView>
      <TopSafeAreaBlur topInset={topInset} intensity={t.blurIntensity} fade={t.blurFade} whiteness={t.blurWhite} extent={t.blurExtent} />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Footer pieces                                                        */
/* ------------------------------------------------------------------ */

/** Existing "NO SUBMISSION" section, restyled without a card. */
export function ResultsNoSubmission({ members }: { members: readonly { id: string; username: string }[] }) {
  if (members.length === 0) return null;
  return (
    <View style={styles.noSub}>
      <Text style={styles.caption}>NO SUBMISSION</Text>
      {members.map((m) => (
        <View key={m.id} style={styles.noSubRow}>
          <Text style={styles.noSubName}>
            {m.username} <Text style={styles.noSubMeta}>(no submission)</Text>
          </Text>
          <Text style={styles.noSubPts}>0 pts</Text>
        </View>
      ))}
    </View>
  );
}

/** Existing Share Results / Expand Results buttons (same labels and colours). */
export function ResultsActions({ onShare, onExpand }: { onShare: () => void; onExpand: () => void }) {
  return (
    <View style={styles.actions}>
      <Pressable
        onPress={onShare}
        style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.shareText}>Share Results</Text>
      </Pressable>
      <Pressable
        onPress={onExpand}
        style={({ pressed }) => [styles.expandBtn, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.expandText}>Expand Results</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flex: 1, backgroundColor: colors.bg },

  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: GUTTER,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  backBtn: { width: 32, height: 32, justifyContent: 'center', marginTop: 1 },
  headerText: { flex: 1, minWidth: 0 },
  roundTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3, color: colors.textPrimary },
  roundTheme: { fontSize: 14, fontWeight: '500', color: colors.textSecondary, marginTop: 1 },
  statusPill: { flexShrink: 0, marginTop: 2 },
  statusPillInner: { paddingHorizontal: 12, height: 30, justifyContent: 'center' },
  statusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.textPrimary },

  record: { position: 'absolute' },
  collapsedText: { position: 'absolute', top: 0, justifyContent: 'center' },
  rankBig: { fontSize: 34, fontWeight: '800', letterSpacing: -1, color: colors.textPrimary },
  rankBigWinner: { fontSize: 40 },
  // Hangs after the rank (outside its box) so points align under the rank.
  rankEmoji: { position: 'absolute', left: '100%', marginLeft: 6, top: 11, fontSize: 25 },
  placeEmoji: { fontSize: 11 },
  tieNote: { marginTop: 4, fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  pointsSmall: { fontSize: 15, fontWeight: '600', color: colors.textSecondary, marginTop: -2 },
  youTag: { marginTop: 6, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.accent },

  info: { position: 'absolute' },
  place: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, color: colors.textSecondary, marginBottom: 3 },
  title: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3, color: colors.textPrimary },
  artist: { fontSize: 15, fontWeight: '500', color: colors.textSecondary, marginTop: 1 },
  caption: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9, color: colors.textTertiary, marginTop: 12, marginBottom: 5 },
  submitter: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', maxWidth: '100%' },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: 24, height: 24 },
  username: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  youTagInline: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.accent },
  pointsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 4 },
  points: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: colors.accent },
  pointsUnit: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: colors.textSecondary, marginTop: 6 },
  platforms: { flexDirection: 'row', gap: 10, marginTop: 8 },
  platformBtn: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  noSub: { paddingHorizontal: GUTTER + 4, marginTop: 8 },
  noSubRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  noSubName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  noSubMeta: { fontWeight: '500', color: colors.textTertiary },
  noSubPts: { fontSize: 14, fontWeight: '700', color: colors.textTertiary },

  actions: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 32, gap: 10 },
  shareBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, paddingVertical: 14, borderRadius: 50 },
  expandBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  shareText: { color: colors.onAccent, fontSize: 14, fontWeight: '700' },
  expandText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});

