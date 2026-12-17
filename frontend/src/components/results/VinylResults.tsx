import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewProps,
} from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
import GlassSurface, { useGlassMode } from '../ui/GlassSurface';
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
  /** Existing winner designation for this entry (e.g. 'ROUND WINNER', 'TIE · 2 WINNERS'). */
  winnerLabel?: string | null;
}

export interface VinylLayoutTuning extends VinylTuning {
  /** Collapsed record diameter ÷ screen width. */
  diameter: number;
  /** Extra scale for winners (first place hierarchy). */
  winnerScale: number;
  /** Fraction of the record diameter allowed past the screen edge when collapsed. */
  offscreen: number;
  /** Vertical space between collapsed records, in points. */
  spacing: number;
  /** Expanded record diameter ÷ collapsed diameter. */
  expandedScale: number;
  /** Animation speed multiplier (1 = default; 2 = twice as slow). */
  animSlowdown: number;
}

export const VINYL_LAYOUT_DEFAULTS: VinylLayoutTuning = {
  ...VINYL_DEFAULTS,
  diameter: 0.6,
  winnerScale: 1.2,
  offscreen: 0.18,
  spacing: 26,
  expandedScale: 0.52,
  animSlowdown: 1,
};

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

/* ------------------------------------------------------------------ */
/* Header (completed rounds)                                            */
/* ------------------------------------------------------------------ */

/** Height of the soft blur-to-transparent tail below the header bar. */
const HEADER_FADE = 30;

/**
 * Floating frosted header (completed rounds). Sits over the scrolling records
 * and extends behind the status bar. Background: the approved masked
 * BlurView + white tint (as FolderGlass), faded out over a soft tail with a
 * gradient mask, so records blur and dissolve as they pass underneath — no
 * divider, no hard edge, no shadow. Android: translucent white fade (no
 * blur). Reduce Transparency: solid white with the same soft tail.
 */
export function ResultsHeader({
  roundNumber,
  theme,
  statusLabel,
  onBack,
  topInset = 0,
}: {
  roundNumber: number;
  theme?: string | null;
  /** Existing status, shown uppercase (e.g. COMPLETED). */
  statusLabel: string;
  onBack: () => void;
  /** Safe-area top inset; the frosting extends behind the status bar. */
  topInset?: number;
}) {
  const mode = useGlassMode('auto');
  const [barH, setBarH] = useState(topInset + 64);
  const bgH = barH + HEADER_FADE;
  const solid = barH / bgH; // mask stays opaque to here, then fades

  return (
    <View onLayout={(e) => setBarH(Math.ceil(e.nativeEvent.layout.height))} style={{ paddingTop: topInset }}>
      <View style={[styles.headerBg, { height: bgH }]} pointerEvents="none">
        {mode === 'native' || mode === 'blur' ? (
          <MaskedView
            style={StyleSheet.absoluteFill}
            maskElement={
              <LinearGradient
                colors={['#000', '#000', 'rgba(0,0,0,0.55)', 'transparent']}
                locations={[0, solid * 0.82, solid, 1]}
                style={StyleSheet.absoluteFill}
              />
            }
          >
            <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, styles.headerTint]} />
          </MaskedView>
        ) : (
          <LinearGradient
            colors={
              mode === 'opaque'
                ? ['#FFFFFF', '#FFFFFF', 'rgba(255,255,255,0)']
                : ['rgba(255,255,255,0.97)', 'rgba(255,255,255,0.92)', 'rgba(255,255,255,0)']
            }
            locations={[0, solid, 1]}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>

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
          <Text style={styles.roundTitle} numberOfLines={1} accessibilityRole="header">
            Round {roundNumber}
          </Text>
          {!!theme && (
            <Text style={styles.roundTheme} numberOfLines={2}>
              {theme}
            </Text>
          )}
        </View>
        <GlassSurface radius={999} tint="light" shadow="sm" style={styles.statusPill} contentStyle={styles.statusPillInner}>
          <Text style={styles.statusText} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {statusLabel.toUpperCase()}
          </Text>
        </GlassSurface>
      </View>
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
  const left = index % 2 === 0;
  const isWinner = !!entry.winnerLabel;

  // Collapsed geometry.
  const D = Math.round(W * t.diameter * (isWinner ? t.winnerScale : 1));
  const pad = vinylGlowPad(D, t.glowSpread);
  const box = D + pad * 2;
  const off = D * t.offscreen;
  const Hc = D + t.spacing;
  const cxC = left ? D / 2 - off : W - D / 2 + off;
  const cyC = Hc / 2;
  const collapsedTextW = Math.max(90, W - (D - off) - 14 - GUTTER);

  // Expanded geometry.
  const s = t.expandedScale;
  const De = D * s;
  const sideInfoW = W - GUTTER * 2 - De - INFO_GAP;
  const stacked = sideInfoW < MIN_SIDE_INFO;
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
  const a11y = `${ordinal} place, ${entry.title} by ${entry.artist}, ${entry.points} points${
    entry.winnerLabel ? `, ${entry.winnerLabel.toLowerCase()}` : ''
  }`;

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
            [left ? 'right' : 'left']: GUTTER,
            alignItems: left ? 'flex-start' : 'flex-end',
          },
          collapsedTextStyle,
        ]}
        pointerEvents={expanded ? 'none' : 'box-none'}
        accessibilityElementsHidden={expanded}
        importantForAccessibility={expanded ? 'no-hide-descendants' : 'auto'}
      >
        <Pressable onPress={toggle} accessible={false} style={{ alignItems: left ? 'flex-start' : 'flex-end' }}>
          {isWinner && (
            <View style={styles.winnerRow}>
              <Ionicons name={entry.winnerLabel!.startsWith('TIE') ? 'ribbon' : 'trophy'} size={13} color={colors.accent} />
              <Text style={styles.winnerLabel} numberOfLines={1}>
                {entry.winnerLabel}
              </Text>
            </View>
          )}
          <Text style={[styles.rankBig, isWinner && styles.rankBigWinner]} maxFontSizeMultiplier={1.3}>
            {ordinal}
          </Text>
          <Text style={styles.pointsSmall} maxFontSizeMultiplier={1.4}>
            {entry.points} {entry.points === 1 ? 'pt' : 'pts'}
          </Text>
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
          {isWinner && (
            <View style={styles.winnerRow}>
              <Ionicons name={entry.winnerLabel!.startsWith('TIE') ? 'ribbon' : 'trophy'} size={12} color={colors.accent} />
              <Text style={styles.winnerLabel} numberOfLines={1}>
                {entry.winnerLabel}
              </Text>
            </View>
          )}
          <Text style={styles.place}>{ordinal} place</Text>
          <Text style={styles.title} numberOfLines={3}>
            {entry.title}
          </Text>
          <Text style={styles.artist} numberOfLines={2}>
            {entry.artist}
          </Text>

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
            <Text style={styles.username} numberOfLines={1}>
              {entry.submitter.username}
            </Text>
            {entry.isMe && <Text style={styles.youTagInline}>YOU</Text>}
          </Pressable>

          <View style={styles.pointsRow}>
            <Text style={styles.points} maxFontSizeMultiplier={1.3}>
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
  /** Floating header (ResultsHeader); content scrolls underneath it. */
  header?: React.ReactNode;
  footer?: React.ReactNode;
  refreshControl?: ScrollViewProps['refreshControl'];
  contentBottomInset?: number;
}

/**
 * The scrolling vinyl composition. Any number of records can be open at
 * once; tapping a record toggles only that record. Expansion is local UI
 * state: it resets whenever this component mounts (leaving and returning
 * to the screen starts with everything collapsed). Expanding grows a row
 * downward, so the tapped record never moves under the user's finger.
 */
export function VinylResultsList({
  entries,
  width,
  tuning,
  glowSource = 'artwork',
  header,
  footer,
  refreshControl,
  contentBottomInset = 0,
  ...slots
}: VinylResultsListProps) {
  const t: VinylLayoutTuning = { ...VINYL_LAYOUT_DEFAULTS, ...tuning };
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [headerH, setHeaderH] = useState(0);

  const onToggle = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Room above the first record for its whole glow, below the header bar.
  const first = entries[0];
  const firstD = first ? Math.round(width * t.diameter * (first.winnerLabel ? t.winnerScale : 1)) : 0;
  const topSpace = headerH + vinylGlowPad(firstD, t.glowSpread) + 6;

  return (
    <View style={styles.scroll}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingTop: topSpace, paddingBottom: contentBottomInset }}
        scrollIndicatorInsets={{ top: headerH }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <View>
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
      {header != null && (
        <View
          style={styles.headerFloat}
          pointerEvents="box-none"
          onLayout={(e: LayoutChangeEvent) => setHeaderH(Math.ceil(e.nativeEvent.layout.height))}
        >
          {header}
        </View>
      )}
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
          <Text style={styles.noSubName} numberOfLines={1}>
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

  headerFloat: { position: 'absolute', top: 0, left: 0, right: 0 },
  headerBg: { position: 'absolute', top: 0, left: 0, right: 0 },
  headerTint: { backgroundColor: 'rgba(255,255,255,0.72)' },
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
  winnerRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  winnerLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7, color: colors.accent },
  rankBig: { fontSize: 34, fontWeight: '800', letterSpacing: -1, color: colors.textPrimary },
  rankBigWinner: { fontSize: 40 },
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

