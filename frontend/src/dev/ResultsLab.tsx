// DEV ONLY — Design Lab: vinyl Round Results prototype (Checkpoint C).
// Uses the real shared components (VinylRecord, VinylResultsList,
// ResultsHeader, footer pieces) with mock data. The heart and play buttons
// here are visual stand-ins matching the existing LikeButton /
// PreviewPlayButton exactly, so nothing in the lab can save a like, play a
// remote preview or open another app; platform/profile/report/share actions
// show a toast instead.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ConfettiCannon from 'react-native-confetti-cannon';
import { colors } from '../theme/colors';
import VinylRecord from '../components/ui/VinylRecord';
import {
  ResultsActions,
  ResultsHeader,
  ResultsNoSubmission,
  VinylResultsList,
  VINYL_LAYOUT_DEFAULTS,
  type MusicService,
  type VinylLayoutTuning,
  type VinylResultEntry,
} from '../components/results/VinylResults';
import { RESULTS_SETS, type ResultsMockSet } from './resultsMocks';

const WIDTHS = [
  { label: 'Device', w: null as number | null },
  { label: 'SE 375', w: 375 },
  { label: '6.1″ 393', w: 393 },
  { label: 'Max 440', w: 440 },
];

const SERVICE_NAME: Record<MusicService, string> = { spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube' };

/* ------------------------------------------------------------------ */
/* Stand-ins for the existing heart / play (visually identical)         */
/* ------------------------------------------------------------------ */

function MockLike({ initial }: { initial: boolean }) {
  const [liked, setLiked] = useState(initial);
  // Same element, hit slop, opacity, icon, size (20, as in result rows) and
  // colour as LikeButton.
  return (
    <TouchableOpacity
      onPress={() => setLiked((v) => !v)}
      hitSlop={8}
      activeOpacity={0.7}
      style={styles.likeGap}
      accessibilityLabel={liked ? 'Unlike song' : 'Like song'}
      accessibilityRole="button"
    >
      <Ionicons name={liked ? 'heart' : 'heart-outline'} size={20} color="#EF4444" />
    </TouchableOpacity>
  );
}

function MockPlay({ id, playingId, onPress }: { id: string; playingId: string | null; onPress: (id: string) => void }) {
  // Same 36×36 box, hit slop and outline icons as PreviewPlayButton.
  return (
    <Pressable onPress={() => onPress(id)} hitSlop={14} style={styles.playBtn}>
      <Ionicons name={playingId === id ? 'pause-outline' : 'play-outline'} size={16} color="#000000" />
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Full-screen preview                                                  */
/* ------------------------------------------------------------------ */

interface PreviewConfig {
  set: ResultsMockSet;
  tuning: VinylLayoutTuning;
  glowSource: 'artwork' | 'brand';
  width: number | null;
}

function PreviewScreen({ cfg, onClose }: { cfg: PreviewConfig; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const W = Math.min(cfg.width ?? screenW, screenW);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const liked = useMemo(() => new Set(cfg.set.liked), [cfg.set]);
  const noPreview = useMemo(() => new Set(cfg.set.noPreview), [cfg.set]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const onPlay = useCallback(
    (id: string) => {
      if (noPreview.has(id)) {
        say('Preview unavailable (existing handling: stays on play)');
        return;
      }
      setPlayingId((cur) => (cur === id ? null : id));
    },
    [noPreview, say],
  );

  const renderLike = useCallback((e: VinylResultEntry) => <MockLike initial={liked.has(e.id)} />, [liked]);
  const renderPlay = useCallback(
    (e: VinylResultEntry) => <MockPlay id={e.id} playingId={playingId} onPress={onPlay} />,
    [playingId, onPlay],
  );
  const onOpenService = useCallback(
    (e: VinylResultEntry, s: MusicService) => say(`Would open ${SERVICE_NAME[s]} search: “${e.title} ${e.artist}”`),
    [say],
  );
  // Opening a profile leaves the screen; on return every record is collapsed.
  const onOpenProfile = useCallback(
    (e: VinylResultEntry) => {
      say(`Would open @${e.submitter.username}'s profile — on return, records reset`);
      setResetToken((n) => n + 1);
    },
    [say],
  );
  const onReport = useCallback((e: VinylResultEntry) => say(`Would open “Report this song” for ${e.title}`), [say]);

  return (
    <View style={styles.previewRoot}>
      <View style={[styles.previewFrame, { width: W }]}>
        <View style={styles.clip}>
          <VinylResultsList
            key={cfg.set.key}
            entries={cfg.set.entries}
            width={W}
            tuning={cfg.tuning}
            glowSource={cfg.glowSource}
            topInset={insets.top}
            resetToken={resetToken}
            header={
              <ResultsHeader
                roundNumber={cfg.set.roundNumber}
                theme={cfg.set.theme}
                statusLabel="Completed"
                onBack={onClose}
              />
            }
            renderLike={renderLike}
            renderPlay={renderPlay}
            onOpenService={onOpenService}
            onOpenProfile={onOpenProfile}
            onReport={onReport}
            contentBottomInset={insets.bottom}
            footer={
              <>
                <ResultsNoSubmission members={cfg.set.nonSubmitters} />
                <ResultsActions
                  onShare={() => say('Would open the existing Share Results sheet')}
                  onExpand={() => say('Would open the existing Results Grid')}
                />
              </>
            }
          />
        </View>
      </View>

      {/* Existing confetti: same cannon settings, never blocks touches. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ConfettiCannon
          count={120}
          origin={{ x: Dimensions.get('window').width / 2, y: 0 }}
          autoStart
          fadeOut
          fallSpeed={2500}
          colors={[colors.accent, '#F59E0B', colors.accent, '#F59E0B', colors.accent]}
        />
      </View>

      {toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 16 }]} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Lab section                                                          */
/* ------------------------------------------------------------------ */

type Num = { key: keyof VinylLayoutTuning; label: string; step: number; min: number; max: number; fmt?: (v: number) => string };
const STEPPERS: Num[] = [
  { key: 'winnerSize', label: 'Winner size (× width)', step: 0.02, min: 0.5, max: 0.9 },
  { key: 'minSize', label: 'Smallest record', step: 0.02, min: 0.3, max: 0.7 },
  { key: 'maxSize', label: 'Largest record', step: 0.02, min: 0.4, max: 0.86 },
  { key: 'offMin', label: 'Least off-screen', step: 0.02, min: 0, max: 0.4 },
  { key: 'offMax', label: 'Most off-screen', step: 0.02, min: 0.04, max: 0.5 },
  { key: 'spacing', label: 'Vertical spacing', step: 4, min: -8, max: 60, fmt: (v) => `${v}pt` },
  { key: 'expandedSize', label: 'Expanded size (× width)', step: 0.02, min: 0.24, max: 0.5 },
  { key: 'labelRatio', label: 'Centre label', step: 0.02, min: 0.36, max: 0.6 },
  { key: 'grooves', label: 'Grooves', step: 2, min: 0, max: 30, fmt: (v) => String(v) },
  { key: 'glowOpacity', label: 'Glow intensity', step: 0.04, min: 0, max: 0.8 },
  { key: 'glowSpread', label: 'Glow spread', step: 0.03, min: 0.06, max: 0.45 },
  { key: 'blurIntensity', label: 'Top blur intensity', step: 4, min: 0, max: 80, fmt: (v) => String(v) },
  { key: 'blurFade', label: 'Top blur fade', step: 2, min: 0, max: 40, fmt: (v) => `${v}pt` },
  { key: 'blurWhite', label: 'Top blur whiteness', step: 0.04, min: 0, max: 1 },
  { key: 'blurExtent', label: 'Top blur ends (× safe area)', step: 0.04, min: 0.4, max: 1 },
  { key: 'textGap', label: 'Glow → rank gap', step: 2, min: 0, max: 40, fmt: (v) => `${v}pt` },
  { key: 'animSlowdown', label: 'Animation time', step: 0.25, min: 0.5, max: 4, fmt: (v) => `${v}×` },
];

export function ResultsLabSection({
  Section,
  Segmented,
  Stepper,
}: {
  Section: React.ComponentType<{ title: string; children: React.ReactNode }>;
  Segmented: React.ComponentType<{ options: string[]; value: number; onChange: (i: number) => void }>;
  Stepper: React.ComponentType<{ label: string; value: string; onDec: () => void; onInc: () => void }>;
}) {
  const [setIdx, setSetIdx] = useState(0);
  const [tuning, setTuning] = useState<VinylLayoutTuning>(VINYL_LAYOUT_DEFAULTS);
  const [glowSource, setGlowSource] = useState<'artwork' | 'brand'>('artwork');
  const [widthIdx, setWidthIdx] = useState(0);
  const [open, setOpen] = useState(false);

  const bump = (n: Num, dir: 1 | -1) =>
    setTuning((t) => {
      const v = Math.round((t[n.key] + dir * n.step) * 100) / 100;
      return { ...t, [n.key]: Math.min(n.max, Math.max(n.min, v)) };
    });

  const sample = 104;
  const sampleSet = RESULTS_SETS[0].entries;
  return (
    <Section title="Round Results · vinyl (Checkpoint C)">
      <Text style={styles.note}>
        Prototype of the completed-round Results screen. Open the full-screen preview to review it as it would
        appear in the app (the back arrow closes it). All records start collapsed; any number can be open at
        once. Settings below apply to the preview.
      </Text>

      <View style={styles.samples}>
        {[sampleSet[0], sampleSet[1], sampleSet[2], sampleSet[3], sampleSet[4], sampleSet[5], sampleSet[6]]
          .filter(Boolean)
          .map((e) => (
            <View key={e.id} style={styles.sample}>
              <VinylRecord size={sample} artwork={e.artwork} {...tuning} glowSource={glowSource} />
              <Text style={styles.sampleCap} numberOfLines={1}>
                {e.title}
              </Text>
            </View>
          ))}
      </View>

      <Pressable onPress={() => setOpen(true)} style={styles.openBtn} accessibilityRole="button">
        <Ionicons name="expand" size={16} color={colors.onAccent} />
        <Text style={styles.openText}>Open full-screen preview</Text>
      </Pressable>

      <Text style={styles.cap}>Data</Text>
      <Segmented options={RESULTS_SETS.map((s) => s.label)} value={setIdx} onChange={setSetIdx} />
      <Text style={styles.cap}>Glow colour</Text>
      <Segmented
        options={['From artwork', 'Riff purple']}
        value={glowSource === 'artwork' ? 0 : 1}
        onChange={(i) => setGlowSource(i === 0 ? 'artwork' : 'brand')}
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
      <Pressable onPress={() => setTuning(VINYL_LAYOUT_DEFAULTS)} style={styles.resetBtn} accessibilityRole="button">
        <Text style={styles.resetText}>Reset to defaults</Text>
      </Pressable>
      <Text style={styles.note}>
        Widths wider than this phone are clamped to the screen. Mock actions never call the API, play audio or
        open other apps — they show a message instead.
      </Text>

      <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <SafeAreaProvider>
          <PreviewScreen
            cfg={{
              set: RESULTS_SETS[setIdx],
              tuning,
              glowSource,
              width: WIDTHS[widthIdx].w,
            }}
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
  samples: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 8 },
  sample: { alignItems: 'center', width: 124, marginBottom: 6 },
  sampleCap: { fontSize: 11, color: colors.textSecondary, marginTop: -6, maxWidth: 116 },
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
  previewFrame: { flex: 1, backgroundColor: colors.bg },
  clip: { flex: 1, overflow: 'hidden' },
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(22,22,24,0.9)',
  },
  toastText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  likeGap: { marginRight: 8 },
  playBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
