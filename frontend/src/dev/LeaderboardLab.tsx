// DEV ONLY — Design Lab: Leaderboard redesign prototype.
// Uses the real LeaderboardPage with mock data. Profile taps show a message;
// nothing calls the API or changes any account. The bottom navigation in the
// preview is a visual stand-in of the existing floating tab bar (same
// geometry and glass) so overlap with the vinyl can be judged; tap Home to
// leave the preview.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import LeaderboardPage, {
  LEADERBOARD_DEFAULTS,
  LEADERBOARD_TYPE,
  SCOPE_LABELS,
  formatRank,
  type LeaderboardScope,
  type LeaderboardTuning,
} from '../components/leaderboard/LeaderboardPage';
import { EMPTY_TEXT, LEADERBOARD_SETS, MOCK_VIEWER_ID, type LeaderboardMockSet } from './leaderboardMocks';

const WIDTHS = [
  { label: 'Device', w: null as number | null },
  { label: 'SE 375', w: 375 },
  { label: '6.1″ 393', w: 393 },
  { label: 'Max 440', w: 440 },
];
// Same value the real tab layout exports (FLOATING_NAV_CLEARANCE).
const NAV_CLEARANCE = 150;

/* ------------------------------------------------------------------ */
/* Preview                                                              */
/* ------------------------------------------------------------------ */

function NavStandIn({ onHome }: { onHome: () => void }) {
  const insets = useSafeAreaInsets();
  const tab = (icon: keyof typeof Ionicons.glyphMap, onPress?: () => void) => (
    <Pressable onPress={onPress} style={styles.navTab} accessibilityLabel={onPress ? 'Home (leaves preview)' : undefined}>
      <View style={styles.navClip}>
        <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} />
      </View>
      <Ionicons name={icon} size={22} color={colors.textTertiary} />
    </Pressable>
  );
  return (
    <View style={[styles.navWrap, { bottom: insets.bottom + 12 }]}>
      {tab('home-outline', onHome)}
      {tab('headset-outline')}
      <View style={[styles.navTab, styles.navActive]}>
        <Ionicons name="trophy-outline" size={22} color={colors.textPrimary} />
        <Text style={styles.navLabel}>Leaderboard</Text>
      </View>
      {tab('person-outline')}
    </View>
  );
}

function PreviewScreen({
  set,
  tuning,
  width,
  onClose,
}: {
  set: LeaderboardMockSet;
  tuning: LeaderboardTuning;
  width: number | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const W = Math.min(width ?? screenW, screenW);
  const [scope, setScope] = useState<LeaderboardScope>('all');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Mimics the real screen: a filter change shows skeleton rows briefly.
  const onScopeChange = useCallback((s: LeaderboardScope) => {
    setScope(s);
    setLoading(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLoading(false), 450);
  }, []);
  const onOpenProfile = useCallback((id: string) => {
    setToast(id === MOCK_VIEWER_ID ? 'Would open your profile' : 'Would open this member’s profile');
    setTimeout(() => setToast(null), 1600);
  }, []);

  return (
    <View style={styles.previewRoot}>
      <View style={[styles.previewFrame, { width: W }]}>
        <LeaderboardPage
          key={set.key}
          entries={loading ? null : set.scopes[scope]}
          scope={scope}
          onScopeChange={onScopeChange}
          viewerId={MOCK_VIEWER_ID}
          emptyText={EMPTY_TEXT[scope]}
          onOpenProfile={onOpenProfile}
          width={W}
          topInset={insets.top}
          bottomClearance={NAV_CLEARANCE}
          tuning={tuning}
        />
        <NavStandIn onHome={onClose} />
      </View>
      {toast && (
        <View style={[styles.toast, { top: insets.top + 8 }]} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Lab section                                                          */
/* ------------------------------------------------------------------ */

type Num = { key: keyof LeaderboardTuning; label: string; step: number; min: number; max: number; fmt?: (v: number) => string };
const pt = (v: number) => `${v}pt`;
const STEPPERS: Num[] = [
  { key: 'titleSize', label: 'Title size', step: 2, min: 28, max: 60, fmt: pt },
  { key: 'avatarSize', label: 'Avatar size', step: 4, min: 32, max: 72, fmt: pt },
  { key: 'avatarRadius', label: 'Avatar corner radius', step: 1, min: 0, max: 16, fmt: pt },
  { key: 'rowSpacing', label: 'Row spacing', step: 1, min: 2, max: 20, fmt: pt },
  { key: 'rankSize', label: 'Rank size', step: 1, min: 12, max: 22, fmt: pt },
  { key: 'pointsSize', label: 'Points size', step: 1, min: 13, max: 24, fmt: pt },
  { key: 'vinylSize', label: 'Vinyl size at top (× width)', step: 0.04, min: 0.5, max: 1.3 },
  { key: 'vinylMin', label: 'Vinyl size scrolled', step: 0.04, min: 0.2, max: 0.9 },
  { key: 'vinylOff', label: 'Vinyl off-screen', step: 0.02, min: 0, max: 0.6 },
  { key: 'glowOpacity', label: 'Glow intensity', step: 0.05, min: 0, max: 1 },
  { key: 'glowSpread', label: 'Glow spread', step: 0.04, min: 0.04, max: 0.7 },
  { key: 'shrinkDistance', label: 'Scroll to shrink', step: 20, min: 40, max: 600, fmt: pt },
];

export function LeaderboardLabSection({
  Section,
  Segmented,
  Stepper,
}: {
  Section: React.ComponentType<{ title: string; children: React.ReactNode }>;
  Segmented: React.ComponentType<{ options: string[]; value: number; onChange: (i: number) => void }>;
  Stepper: React.ComponentType<{ label: string; value: string; onDec: () => void; onInc: () => void }>;
}) {
  const [setIdx, setSetIdx] = useState(0);
  const [widthIdx, setWidthIdx] = useState(0);
  const [tuning, setTuning] = useState<LeaderboardTuning>(LEADERBOARD_DEFAULTS);
  const [open, setOpen] = useState(false);

  const bump = (n: Num, dir: 1 | -1) =>
    setTuning((t) => {
      const v = Math.round((t[n.key] + dir * n.step) * 100) / 100;
      return { ...t, [n.key]: Math.min(n.max, Math.max(n.min, v)) };
    });

  return (
    <Section title="Leaderboard (prototype)">
      <Text style={styles.note}>
        Editorial tracklist leaderboard. Open the full-screen preview, scroll to watch the vinyl shrink, and try
        the filter menu. Tap Home in the preview to leave it. Settings below apply to the preview.
      </Text>

      <Text style={styles.cap}>Type hierarchy (proposal)</Text>
      <View style={styles.typeCard}>
        <Text style={[LEADERBOARD_TYPE.display, { fontSize: tuning.titleSize * 0.6 }]}>Display title</Text>
        <Text style={LEADERBOARD_TYPE.control}>{SCOPE_LABELS.all} · control 15 semibold</Text>
        <Text style={LEADERBOARD_TYPE.name}>Username · 16 semibold</Text>
        <Text>
          <Text style={[LEADERBOARD_TYPE.rank, { fontSize: tuning.rankSize }]}>{formatRank(7)} · rank tabular  </Text>
          <Text style={[LEADERBOARD_TYPE.points, { fontSize: tuning.pointsSize }]}>128 </Text>
          <Text style={LEADERBOARD_TYPE.unit}>pts</Text>
        </Text>
      </View>

      <Pressable onPress={() => setOpen(true)} style={styles.openBtn} accessibilityRole="button">
        <Ionicons name="expand" size={16} color={colors.onAccent} />
        <Text style={styles.openText}>Open full-screen preview</Text>
      </Pressable>

      <Text style={styles.cap}>Data</Text>
      <Segmented options={LEADERBOARD_SETS.map((s) => s.label)} value={setIdx} onChange={setSetIdx} />
      <Text style={styles.cap}>Text halo over the vinyl</Text>
      <Segmented
        options={['On', 'Off']}
        value={tuning.halo > 0 ? 0 : 1}
        onChange={(i) => setTuning((t) => ({ ...t, halo: i === 0 ? 1 : 0 }))}
      />
      <Text style={styles.cap}>Preview width</Text>
      <Segmented options={WIDTHS.map((w) => w.label)} value={widthIdx} onChange={setWidthIdx} />

      {STEPPERS.map((n) => (
        <Stepper
          key={n.key}
          label={n.label}
          value={n.fmt ? n.fmt(tuning[n.key]) : tuning[n.key].toFixed(2)}
          onDec={() => bump(n, -1)}
          onInc={() => bump(n, 1)}
        />
      ))}
      <Pressable onPress={() => setTuning(LEADERBOARD_DEFAULTS)} style={styles.resetBtn} accessibilityRole="button">
        <Text style={styles.resetText}>Reset to defaults</Text>
      </Pressable>
      <Text style={styles.note}>
        Filters in each data set: Short has no Friends and Edge has no Following/Friends, to show the empty
        states. Mock ranks within a filter are recomputed from points.
      </Text>

      <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <SafeAreaProvider>
          <PreviewScreen
            set={LEADERBOARD_SETS[setIdx]}
            tuning={tuning}
            width={WIDTHS[widthIdx].w}
            onClose={() => setOpen(false)}
          />
        </SafeAreaProvider>
      </Modal>
    </Section>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginHorizontal: 20, marginBottom: 10 },
  cap: { fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginHorizontal: 20, marginTop: 10, marginBottom: 4 },
  typeCard: { marginHorizontal: 20, padding: 14, gap: 6, borderRadius: 12, backgroundColor: colors.surface2 },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginVertical: 10,
    paddingVertical: 14,
    borderRadius: 50,
    backgroundColor: colors.accent,
  },
  openText: { color: colors.onAccent, fontSize: 15, fontWeight: '700' },
  resetBtn: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  resetText: { color: colors.accent, fontWeight: '700' },
  previewRoot: { flex: 1, backgroundColor: '#E5E5EA', alignItems: 'center' },
  previewFrame: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  navWrap: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 },
  navTab: {
    height: 44,
    minWidth: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderFaint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  navClip: { ...StyleSheet.absoluteFillObject, borderRadius: 22, overflow: 'hidden' },
  navActive: { backgroundColor: colors.bg, paddingHorizontal: 14, gap: 7 },
  navLabel: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(20,20,24,0.9)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    maxWidth: '86%',
  },
  toastText: { color: '#fff', fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
