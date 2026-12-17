import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent, type ListRenderItemInfo } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { haptic } from '../../utils/haptics';
import { formatPoints } from '../../utils/formatPoints';
import GlassSurface from '../ui/GlassSurface';
import TopSafeAreaBlur from '../ui/TopSafeAreaBlur';

/* ------------------------------------------------------------------ */
/* Types, tuning, typography                                            */
/* ------------------------------------------------------------------ */

export type LeaderboardScope = 'all' | 'following' | 'friends';

export const SCOPE_LABELS: Record<LeaderboardScope, string> = {
  all: 'All Members',
  following: 'Following',
  friends: 'Friends',
};
const SCOPES: LeaderboardScope[] = ['all', 'following', 'friends'];

/** Same fields as the API's LeaderboardEntry (avatar may be a bundled image in the lab). */
export interface LeaderboardRowData {
  user_id: string;
  username: string;
  avatar_url: string | number | null;
  all_time_points: number;
  rank: number;
}

export interface LeaderboardTuning {
  /** Page title size (pt). */
  titleSize: number;
  avatarSize: number;
  avatarRadius: number;
  /** Vertical padding of each row (pt). */
  rowSpacing: number;
  rankSize: number;
  pointsSize: number;
  /** Vinyl diameter at the top of the page, × width. */
  vinylSize: number;
  /** Vinyl diameter once scrolled, × width. */
  vinylMin: number;
  /** Share of the vinyl past the right and bottom edges. */
  vinylOff: number;
  glowOpacity: number;
  /** Glow reach beyond the record, × diameter. */
  glowSpread: number;
  /** Scroll distance over which the vinyl shrinks (pt). */
  shrinkDistance: number;
  /** How far beyond the record the list fades out, × diameter (follows the curve). */
  fadeReach: number;
}

export const LEADERBOARD_DEFAULTS: LeaderboardTuning = {
  titleSize: 44,
  avatarSize: 48,
  avatarRadius: 6,
  rowSpacing: 9,
  rankSize: 15,
  pointsSize: 17,
  vinylSize: 0.92,
  vinylMin: 0.42,
  vinylOff: 0.34,
  glowOpacity: 0.5,
  glowSpread: 0.32,
  shrinkDistance: 220,
  fadeReach: 0.22,
};

/**
 * Proposed type hierarchy (Leaderboard first; not applied app-wide yet):
 *  - Display title: 44 / heavy (800) / −1.6 tracking — the one bold moment.
 *  - Control label: 15 / semibold (600).
 *  - Primary row text (usernames): 16 / semibold (600) / 21 line height.
 *  - Numerals (ranks, points): tabular figures so columns line up;
 *    ranks medium (500) in secondary grey, points bold (700) in primary.
 *  - Units and captions: 12 / medium (500) / tertiary grey.
 */
export const LEADERBOARD_TYPE = {
  display: {
    fontWeight: '800' as const,
    letterSpacing: -1.6,
    color: colors.textPrimary,
  },
  control: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: colors.textPrimary,
  },
  name: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '600' as const,
    color: colors.textPrimary,
  },
  rank: {
    fontWeight: '500' as const,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums' as const],
  },
  points: {
    fontWeight: '700' as const,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums' as const],
  },
  unit: {
    fontSize: 12,
    fontWeight: '500' as const,
    color: colors.textTertiary,
  },
};

/** 01, 02 … 99, then 100, 101 … (server ranks, so ties share a number). */
export function formatRank(rank: number): string {
  return rank < 10 ? `0${rank}` : String(rank);
}

const GUTTER = 20;

/* ------------------------------------------------------------------ */
/* Row                                                                  */
/* ------------------------------------------------------------------ */

const LeaderboardRow = memo(function LeaderboardRow({
  item,
  isMe,
  t,
  onOpenProfile,
}: {
  item: LeaderboardRowData;
  isMe: boolean;
  t: LeaderboardTuning;
  onOpenProfile: (userId: string) => void;
}) {
  const pts = formatPoints(item.all_time_points);
  return (
    <Pressable
      onPress={() => onOpenProfile(item.user_id)}
      style={({ pressed }) => [styles.row, { paddingVertical: t.rowSpacing }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Rank ${item.rank}, ${item.username}${isMe ? ', you' : ''}, ${pts} points. Open profile`}
    >
      <Text
        style={[
          LEADERBOARD_TYPE.rank,
          styles.rank,
          { fontSize: t.rankSize, width: t.rankSize * 2.2 },
          isMe && styles.accent,
        ]}
      >
        {formatRank(item.rank)}
      </Text>
      <View
        style={[
          styles.avatar,
          {
            width: t.avatarSize,
            height: t.avatarSize,
            borderRadius: t.avatarRadius,
          },
        ]}
      >
        {item.avatar_url != null && item.avatar_url !== '' ? (
          <Image
            source={typeof item.avatar_url === 'number' ? item.avatar_url : { uri: item.avatar_url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={item.user_id}
          />
        ) : (
          <Ionicons name="person" size={Math.round(t.avatarSize * 0.42)} color={colors.textSecondary} />
        )}
      </View>
      <Text style={[LEADERBOARD_TYPE.name, styles.name, isMe && styles.accent]}>{item.username}</Text>
      <View style={styles.pointsWrap}>
        <Text style={[LEADERBOARD_TYPE.points, { fontSize: t.pointsSize }]}>{pts}</Text>
        <Text style={[LEADERBOARD_TYPE.unit, styles.unit]}>pts</Text>
      </View>
    </Pressable>
  );
});

/* ------------------------------------------------------------------ */
/* Vinyl geometry (shared by the record and the content fade)           */
/* ------------------------------------------------------------------ */

function vinylGeometry(W: number, H: number, t: LeaderboardTuning) {
  const D = W * t.vinylSize;
  return {
    D,
    kMin: Math.min(1, t.vinylMin / t.vinylSize),
    cx: W - D / 2 + t.vinylOff * D,
    cy: H - D / 2 + t.vinylOff * D,
  };
}

/**
 * Record scale for the current scroll position, on the UI thread. Starts at
 * full size at the top of the page (every visit) and shrinks continuously
 * from the first point of scroll; scrolling back restores it. Reduce Motion:
 * no continuous scaling — the record fades out and back in at the small
 * size once scrolling begins (see `useVinylProgress`).
 */
function useVinylScale(scrollY: SharedValue<number>, kMin: number, distance: number, rm: SharedValue<number> | null) {
  return useDerivedValue(() => {
    if (rm) return rm.value < 0.5 ? 1 : kMin;
    return interpolate(scrollY.value, [0, Math.max(1, distance)], [1, kMin], Extrapolation.CLAMP);
  });
}

/** Reduce Motion only: 0 at the top, 1 once scrolled, crossed with a short fade. */
function useReduceMotionSwap(scrollY: SharedValue<number>, enabled: boolean) {
  const target = useDerivedValue(() => (scrollY.value > 4 ? 1 : 0));
  const progress = useSharedValue(0);
  useAnimatedReaction(
    () => target.value,
    (v, prev) => {
      if (enabled && v !== prev) progress.value = withTiming(v, { duration: 220 });
    },
    [enabled],
  );
  return enabled ? progress : null;
}

/* ------------------------------------------------------------------ */
/* Signature vinyl                                                      */
/* ------------------------------------------------------------------ */

// Approved Riff vinyl asset (same file the empty league folders use). The
// disc fills 85.1% of the image and sits slightly off-centre.
const VINYL = require('../../../assets/images/riff-vinyl.png');
const VINYL_DISC = 0.851;
const VINYL_DX = -5.5 / 1254;
const VINYL_DY = 11.5 / 1254;

/**
 * Decorative record anchored to the bottom-right corner (a share of it past
 * the right and bottom edges). Drawn above the list but never in the layout
 * flow and never touchable; the floating tab bar stays above it.
 *
 * Layers, bottom to top, all in one transformed view so they move together:
 *  1. a soft white radial fade that dissolves rows as they approach the
 *     record (invisible on the white page; follows the record's curve);
 *  2. the purple glow;
 *  3. the approved vinyl image.
 * It scales about the screen's bottom-right corner, so it stays anchored
 * there, keeps the same share off-screen, and the fade shrinks with it —
 * rows reappear as the record gets smaller.
 */
function LeaderboardVinyl({
  scale,
  rm,
  width: W,
  height: H,
  t,
}: {
  scale: SharedValue<number>;
  rm: SharedValue<number> | null;
  width: number;
  height: number;
  t: LeaderboardTuning;
}) {
  const { D, kMin, cx, cy } = vinylGeometry(W, H, t);
  const G = D * (1 + 2 * t.glowSpread); // glow diameter
  const F = D * (1 + 2 * t.fadeReach); // content-fade diameter
  const S = Math.max(G, F); // box (centred on the record)
  const img = D / VINYL_DISC;
  const fadeInner = D / F; // fully white up to the record's edge

  const boxStyle = useAnimatedStyle(() => {
    const k = scale.value;
    return {
      opacity: rm ? Math.abs(1 - 2 * rm.value) : 1,
      transform: [{ translateX: (1 - k) * (W - cx) }, { translateY: (1 - k) * (H - cy) }, { scale: k }],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity: kMin >= 1 ? 1 : interpolate(scale.value, [kMin, 1], [0.6, 1], Extrapolation.CLAMP),
  }));

  if (H <= 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.abs, { left: cx - S / 2, top: cy - S / 2, width: S, height: S }, boxStyle]}
    >
      <Svg width={S} height={S} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="lbFade" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={colors.bg} stopOpacity={1} />
            <Stop offset={String(fadeInner)} stopColor={colors.bg} stopOpacity={1} />
            <Stop offset={String(fadeInner + (1 - fadeInner) * 0.35)} stopColor={colors.bg} stopOpacity={0.8} />
            <Stop offset={String(fadeInner + (1 - fadeInner) * 0.7)} stopColor={colors.bg} stopOpacity={0.34} />
            <Stop offset="1" stopColor={colors.bg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={S / 2} cy={S / 2} r={F / 2} fill="url(#lbFade)" />
      </Svg>
      <Animated.View style={[styles.abs, { left: (S - G) / 2, top: (S - G) / 2, width: G, height: G }, glowStyle]}>
        <Svg width={G} height={G}>
          <Defs>
            <RadialGradient id="lbGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={t.glowOpacity} />
              <Stop
                offset={String(0.5 / (1 + 2 * t.glowSpread))}
                stopColor={colors.accent}
                stopOpacity={t.glowOpacity}
              />
              <Stop
                offset={String((0.5 + t.glowSpread * 0.45) / (1 + 2 * t.glowSpread))}
                stopColor="#A78BFA"
                stopOpacity={t.glowOpacity * 0.45}
              />
              <Stop offset="1" stopColor="#A78BFA" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={G / 2} cy={G / 2} r={G / 2} fill="url(#lbGlow)" />
        </Svg>
      </Animated.View>
      <Image
        source={VINYL}
        style={{
          position: 'absolute',
          width: img,
          height: img,
          left: S / 2 - img / 2 - VINYL_DX * img,
          top: S / 2 - img / 2 - VINYL_DY * img,
        }}
        contentFit="contain"
      />
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Filter: glass pill + compact glass dropdown                          */
/* ------------------------------------------------------------------ */

function ScopeTrigger({
  scope,
  open,
  progress,
  onPress,
  triggerRef,
}: {
  scope: LeaderboardScope;
  open: boolean;
  progress: SharedValue<number>;
  onPress: () => void;
  triggerRef: React.RefObject<View | null>;
}) {
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));
  return (
    <View ref={triggerRef} collapsable={false} style={styles.triggerWrap}>
      <Pressable
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Showing ${SCOPE_LABELS[scope]}. Change filter`}
        accessibilityState={{ expanded: open }}
      >
        {/* Not `interactive`: native interactive glass handles touches itself. */}
        <GlassSurface radius={999} tint="light" shadow="sm" contentStyle={styles.trigger} pointerEvents="none">
          <Text style={LEADERBOARD_TYPE.control}>{SCOPE_LABELS[scope]}</Text>
          <Animated.View style={chevronStyle}>
            <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
          </Animated.View>
        </GlassSurface>
      </Pressable>
    </View>
  );
}

/** Dropdown rendered at page level (above the list, the fade and the record). */
function ScopeDropdown({
  scope,
  anchor,
  progress,
  onChoose,
  onDismiss,
}: {
  scope: LeaderboardScope;
  anchor: { x: number; y: number };
  progress: SharedValue<number>;
  onChoose: (s: LeaderboardScope) => void;
  onDismiss: () => void;
}) {
  const menuStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * -6 }, { scale: 0.94 + 0.06 * progress.value }],
  }));
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Tap outside to dismiss (also stops the list scrolling underneath). */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} accessibilityLabel="Close filter menu" />
      <Animated.View style={[styles.menu, { left: anchor.x, top: anchor.y }, menuStyle]} accessibilityViewIsModal>
        {/* Glass is a background layer only, so nothing native sits between
            the finger and the option buttons. */}
        <GlassSurface radius={16} tint="light" shadow="md" style={StyleSheet.absoluteFill} pointerEvents="none" />
        <View style={styles.menuOptions}>
          {SCOPES.map((s, i) => {
            const active = s === scope;
            return (
              <Pressable
                key={s}
                onPress={() => onChoose(s)}
                style={({ pressed }) => [styles.option, i > 0 && styles.optionSep, pressed && styles.optionPressed]}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: active }}
              >
                <View style={styles.check}>
                  {active && <Ionicons name="checkmark" size={17} color={colors.accent} />}
                </View>
                <Text style={[LEADERBOARD_TYPE.control, active && styles.optionActive]}>{SCOPE_LABELS[s]}</Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

export interface LeaderboardPageProps {
  /** null while loading (skeleton rows). */
  entries: readonly LeaderboardRowData[] | null;
  scope: LeaderboardScope;
  onScopeChange: (s: LeaderboardScope) => void;
  viewerId?: string | null;
  emptyText: string;
  onOpenProfile: (userId: string) => void;
  width: number;
  topInset: number;
  /** Space kept clear for the floating tab bar. */
  bottomClearance: number;
  tuning?: Partial<LeaderboardTuning>;
}

export default function LeaderboardPage({
  entries,
  scope,
  onScopeChange,
  viewerId,
  emptyText,
  onOpenProfile,
  width,
  topInset,
  bottomClearance,
  tuning,
}: LeaderboardPageProps) {
  const t: LeaderboardTuning = { ...LEADERBOARD_DEFAULTS, ...tuning };
  const reduceMotion = useReducedMotion();
  const [H, setH] = useState(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  const { kMin } = vinylGeometry(width, H, t);
  const rm = useReduceMotionSwap(scrollY, reduceMotion);
  const scale = useVinylScale(scrollY, kMin, t.shrinkDistance, rm);

  // Back at the top (record full size) when the filter changes.
  const listRef = useRef<Animated.FlatList<LeaderboardRowData>>(null);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [scope]);

  // Filter dropdown.
  const pageRef = useRef<View>(null);
  const triggerRef = useRef<View>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState({ x: GUTTER, y: 0 });
  const menuP = useSharedValue(0);
  const dur = reduceMotion ? 0 : 1;
  const openMenu = () => {
    haptic('tap');
    const page = pageRef.current;
    const trig = triggerRef.current;
    if (!page || !trig) return;
    page.measureInWindow((px, py) => {
      trig.measureInWindow((x, y, _w, h) => {
        setAnchor({ x: x - px, y: y - py + h + 8 });
        setMenuOpen(true);
        menuP.value = withTiming(1, {
          duration: 200 * dur,
          easing: Easing.out(Easing.cubic),
        });
      });
    });
  };
  const closeMenu = useCallback(() => {
    menuP.value = withTiming(0, { duration: 140 * dur, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) runOnJS(setMenuOpen)(false);
    });
  }, [dur, menuP]);
  const choose = (s: LeaderboardScope) => {
    haptic('selection');
    if (s !== scope) onScopeChange(s);
    closeMenu();
  };

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LeaderboardRowData>) => (
      <LeaderboardRow item={item} isMe={!!viewerId && item.user_id === viewerId} t={t} onOpenProfile={onOpenProfile} />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewerId, onOpenProfile, JSON.stringify(t)],
  );

  // Extra scroll room belongs after the last entry: enough that the record
  // can always shrink fully, and that the last row can rise clear of the
  // small record and its fade (plus the floating tab bar).
  const smallVisible = width * t.vinylMin * (1 - t.vinylOff) + width * t.vinylMin * t.fadeReach;
  const bottomPad = Math.max(bottomClearance, Math.ceil(smallVisible) + 16);
  const minContent = H > 0 ? H + t.shrinkDistance : 0;

  const header = (
    <View style={styles.header}>
      <Text
        style={[LEADERBOARD_TYPE.display, { fontSize: t.titleSize, lineHeight: Math.round(t.titleSize * 1.08) }]}
        accessibilityRole="header"
      >
        Leaderboard
      </Text>
      <View style={styles.headerGap} />
      <ScopeTrigger scope={scope} open={menuOpen} progress={menuP} onPress={openMenu} triggerRef={triggerRef} />
    </View>
  );

  const empty =
    entries === null ? (
      <View>
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={[styles.row, { paddingVertical: t.rowSpacing }]}>
            <View style={[styles.skel, { width: 22, height: 14 }]} />
            <View
              style={[
                styles.skel,
                {
                  width: t.avatarSize,
                  height: t.avatarSize,
                  borderRadius: t.avatarRadius,
                },
              ]}
            />
            <View style={[styles.skel, { flex: 1, height: 14 }]} />
            <View style={[styles.skel, { width: 34, height: 14 }]} />
          </View>
        ))}
      </View>
    ) : (
      <Text style={styles.empty}>{emptyText}</Text>
    );

  return (
    <View
      ref={pageRef}
      collapsable={false}
      style={styles.page}
      onLayout={(e: LayoutChangeEvent) => setH(Math.round(e.nativeEvent.layout.height))}
    >
      {/* The list: the only thing in the layout flow. */}
      <Animated.FlatList
        ref={listRef}
        style={styles.fill}
        data={entries ?? []}
        keyExtractor={(item) => item.user_id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        // Explicit: no automatic safe-area insets; the top inset is ours.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        contentContainerStyle={{
          paddingTop: topInset,
          paddingBottom: bottomPad,
          minHeight: minContent,
        }}
      />
      {/* Content fade + glow + record (absolute, untouchable). */}
      <LeaderboardVinyl scale={scale} rm={rm} width={width} height={H} t={t} />
      <TopSafeAreaBlur topInset={topInset} />
      {/* Top layer: the filter menu. */}
      {menuOpen && (
        <ScopeDropdown scope={scope} anchor={anchor} progress={menuP} onChoose={choose} onDismiss={closeMenu} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  fill: { flex: 1 },
  abs: { position: 'absolute' },
  header: { paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 10 },
  headerGap: { height: 16 },
  triggerWrap: { alignSelf: 'flex-start' },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 16,
  },
  menu: { position: 'absolute', width: 220 },
  menuOptions: { borderRadius: 16, overflow: 'hidden' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    paddingRight: 16,
  },
  optionSep: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.18)',
  },
  optionPressed: { backgroundColor: 'rgba(120,120,128,0.12)' },
  optionActive: { color: colors.accent },
  check: { width: 40, alignItems: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GUTTER,
    gap: 12,
  },
  pressed: { opacity: 0.6 },
  rank: {},
  avatar: {
    overflow: 'hidden',
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1, minWidth: 0, flexShrink: 1 },
  pointsWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    marginLeft: 8,
  },
  unit: { marginLeft: 1 },
  accent: { color: colors.accent },

  skel: { backgroundColor: colors.surface3, borderRadius: 6 },
  empty: {
    marginTop: 40,
    paddingHorizontal: 40,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
});
