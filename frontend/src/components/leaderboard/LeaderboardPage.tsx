import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ListRenderItemInfo,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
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
  display: { fontWeight: '800' as const, letterSpacing: -1.6, color: colors.textPrimary },
  control: { fontSize: 15, fontWeight: '600' as const, color: colors.textPrimary },
  name: { fontSize: 16, lineHeight: 21, fontWeight: '600' as const, color: colors.textPrimary },
  rank: { fontWeight: '500' as const, color: colors.textSecondary, fontVariant: ['tabular-nums' as const] },
  points: { fontWeight: '700' as const, color: colors.textPrimary, fontVariant: ['tabular-nums' as const] },
  unit: { fontSize: 12, fontWeight: '500' as const, color: colors.textTertiary },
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
      <View style={[styles.avatar, { width: t.avatarSize, height: t.avatarSize, borderRadius: t.avatarRadius }]}>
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
/* Frosted-glass scope menu                                             */
/* ------------------------------------------------------------------ */

export function ScopeMenu({
  scope,
  onChange,
}: {
  scope: LeaderboardScope;
  onChange: (s: LeaderboardScope) => void;
}) {
  const reduceMotion = useReducedMotion();
  const triggerRef = useRef<View>(null);
  const [mounted, setMounted] = useState(false);
  const [anchor, setAnchor] = useState({ x: GUTTER, y: 120 });
  const p = useSharedValue(0);
  const dur = reduceMotion ? 0 : 1;

  const open = () => {
    haptic('tap');
    triggerRef.current?.measureInWindow((x, y, _w, h) => {
      setAnchor({ x, y: y + h + 8 });
      setMounted(true);
      p.value = withTiming(1, { duration: 220 * dur, easing: Easing.out(Easing.cubic) });
    });
  };
  const close = useCallback(() => {
    p.value = withTiming(0, { duration: 150 * dur, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) runOnJS(setMounted)(false);
    });
  }, [dur, p]);

  const choose = (s: LeaderboardScope) => {
    haptic('selection');
    if (s !== scope) onChange(s);
    close();
  };

  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${p.value * 180}deg` }] }));
  const menuStyle = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: (1 - p.value) * -8 }, { scale: 0.92 + 0.08 * p.value }],
  }));

  return (
    <>
      <View ref={triggerRef} collapsable={false} style={styles.triggerWrap}>
        <Pressable
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`Showing ${SCOPE_LABELS[scope]}. Change filter`}
          accessibilityState={{ expanded: mounted }}
        >
          <GlassSurface radius={999} tint="light" shadow="sm" interactive contentStyle={styles.trigger}>
            <Text style={LEADERBOARD_TYPE.control}>{SCOPE_LABELS[scope]}</Text>
            <Animated.View style={chevronStyle}>
              <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
            </Animated.View>
          </GlassSurface>
        </Pressable>
      </View>

      <Modal visible={mounted} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close filter menu" />
        <Animated.View style={[styles.menu, { left: anchor.x, top: anchor.y }, menuStyle]}>
          <GlassSurface radius={18} tint="light" shadow="md">
            {SCOPES.map((s, i) => {
              const active = s === scope;
              return (
                <Pressable
                  key={s}
                  onPress={() => choose(s)}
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
          </GlassSurface>
        </Animated.View>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Signature vinyl (scroll-linked)                                      */
/* ------------------------------------------------------------------ */

// Approved Riff vinyl asset (same file the empty league folders use). The
// disc fills 85.1% of the image and sits slightly off-centre.
const VINYL = require('../../../assets/images/riff-vinyl.png');
const VINYL_DISC = 0.851;
const VINYL_DX = -5.5 / 1254;
const VINYL_DY = 11.5 / 1254;

/**
 * Decorative record in the bottom-right corner, behind the list and the tab
 * bar. Its size is driven straight from the scroll position on the UI thread
 * (no React renders while scrolling): it scales about the screen's
 * bottom-right corner, so it stays anchored there and keeps the same share
 * off-screen. Reduce Motion: stays at its small size.
 *
 * The shrink completes within the list's own scroll range, so by the end of
 * any scrollable list every row sits clear of the (small) record; a list too
 * short to scroll whose last rows would reach the large record starts small.
 */
export function LeaderboardVinyl({
  scrollY,
  width: W,
  height: H,
  t,
  range,
  startSmall = false,
}: {
  scrollY: SharedValue<number>;
  width: number;
  height: number;
  t: LeaderboardTuning;
  /** Scroll distance for the full shrink (≤ the list's scroll range, so the end of any list is reached small). */
  range: number;
  /** Start at the small size (a list that can't scroll but would reach the large record). */
  startSmall?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const D = W * t.vinylSize;
  const kMin = Math.min(1, t.vinylMin / t.vinylSize);
  const G = D * (1 + 2 * t.glowSpread); // glow box
  const cx = W - D / 2 + t.vinylOff * D;
  const cy = H - D / 2 + t.vinylOff * D;
  const img = D / VINYL_DISC;

  const boxStyle = useAnimatedStyle(() => {
    const k =
      reduceMotion || startSmall
        ? kMin
        : range <= 0
          ? 1
          : interpolate(scrollY.value, [0, range], [1, kMin], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: (1 - k) * (W - cx) }, { translateY: (1 - k) * (H - cy) }, { scale: k }],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({
    opacity:
      reduceMotion || startSmall
        ? 0.6
        : range <= 0
          ? 1
          : interpolate(scrollY.value, [0, range], [1, 0.6], Extrapolation.CLAMP),
  }));

  if (H <= 0) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.vinylBox, { left: cx - G / 2, top: cy - G / 2, width: G, height: G }, boxStyle]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, glowStyle]}>
        <Svg width={G} height={G}>
          <Defs>
            <RadialGradient id="lbGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.accent} stopOpacity={t.glowOpacity} />
              <Stop offset={String(0.5 / (1 + 2 * t.glowSpread))} stopColor={colors.accent} stopOpacity={t.glowOpacity} />
              <Stop offset={String((0.5 + t.glowSpread * 0.45) / (1 + 2 * t.glowSpread))} stopColor="#A78BFA" stopOpacity={t.glowOpacity * 0.45} />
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
          left: G / 2 - img / 2 - VINYL_DX * img,
          top: G / 2 - img / 2 - VINYL_DY * img,
        }}
        contentFit="contain"
      />
    </Animated.View>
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
  const [H, setH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // Back at the top when the list changes (filter switch).
  const listRef = useRef<Animated.FlatList<LeaderboardRowData>>(null);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [scope]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LeaderboardRowData>) => (
      <LeaderboardRow item={item} isMe={!!viewerId && item.user_id === viewerId} t={t} onOpenProfile={onOpenProfile} />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewerId, onOpenProfile, JSON.stringify(t)],
  );

  // Layout-only values (recomputed when the list or size changes, never per frame).
  const maxScroll = Math.max(0, contentH - H);
  const listEnd = contentH - bottomClearance; // bottom of the last row, at rest
  const vinylTop = H - width * t.vinylSize * (1 - t.vinylOff);

  const header = (
    <View style={styles.header}>
      <Text style={[LEADERBOARD_TYPE.display, { fontSize: t.titleSize, lineHeight: Math.round(t.titleSize * 1.08) }]} accessibilityRole="header">
        Leaderboard
      </Text>
      <ScopeMenu scope={scope} onChange={onScopeChange} />
    </View>
  );

  const empty =
    entries === null ? (
      <View>
        {Array.from({ length: 9 }, (_, i) => (
          <View key={i} style={[styles.row, { paddingVertical: t.rowSpacing }]}>
            <View style={[styles.skel, { width: 22, height: 14 }]} />
            <View style={[styles.skel, { width: t.avatarSize, height: t.avatarSize, borderRadius: t.avatarRadius }]} />
            <View style={[styles.skel, { flex: 1, height: 14 }]} />
            <View style={[styles.skel, { width: 34, height: 14 }]} />
          </View>
        ))}
      </View>
    ) : (
      <Text style={styles.empty}>{emptyText}</Text>
    );

  return (
    <View style={styles.page} onLayout={(e: LayoutChangeEvent) => setH(Math.round(e.nativeEvent.layout.height))}>
      <LeaderboardVinyl
        scrollY={scrollY}
        width={width}
        height={H}
        t={t}
        range={Math.min(t.shrinkDistance, maxScroll)}
        startSmall={maxScroll <= 0 && listEnd > vinylTop}
      />
      <Animated.FlatList
        ref={listRef}
        data={entries ?? []}
        keyExtractor={(item) => item.user_id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onContentSizeChange={(_w: number, h: number) => setContentH(Math.round(h))}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: topInset, paddingBottom: bottomClearance }}
      />
      <TopSafeAreaBlur topInset={topInset} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  header: { paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 18, gap: 16 },
  triggerWrap: { alignSelf: 'flex-start' },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 16 },
  menu: { position: 'absolute', width: 224 },
  option: { flexDirection: 'row', alignItems: 'center', height: 48, paddingRight: 16 },
  optionSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(60,60,67,0.18)' },
  optionPressed: { backgroundColor: 'rgba(120,120,128,0.12)' },
  optionActive: { color: colors.accent },
  check: { width: 40, alignItems: 'center' },

  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER, gap: 12 },
  pressed: { opacity: 0.6 },
  rank: {},
  avatar: { overflow: 'hidden', backgroundColor: colors.surface3, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, minWidth: 0, flexShrink: 1 },
  pointsWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 3, marginLeft: 8 },
  unit: { marginLeft: 1 },
  accent: { color: colors.accent },

  skel: { backgroundColor: colors.surface3, borderRadius: 6 },
  empty: { marginTop: 40, paddingHorizontal: 40, textAlign: 'center', fontSize: 15, lineHeight: 21, color: colors.textSecondary },
  vinylBox: { position: 'absolute' },
});
