// Riff Design Lab — development-only preview of visual-modernization
// components. Loaded only when __DEV__ (see app/design-lab.tsx).
// Uses local mock data only: no API calls, no auth, no navigation changes.
import React, { useState } from 'react';
import {
  Image as RNImage,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { layout as layoutTokens } from '../theme/spacing';
import GlassSurface, { useGlassMode, type GlassMode, type GlassSurfaceProps } from '../components/ui/GlassSurface';
import { resolveFolderMode, type FolderDebugLayers, type FolderRenderMode } from '../components/ui/FolderGlass';
import LeagueFolder, { LeagueProgressPill } from '../components/ui/LeagueFolder';
import PressableScale from '../components/ui/PressableScale';
import { computeFolderLayout, FOLDER_DEFAULTS } from '../components/ui/folderGeometry';
import { getGlassDiagnostics } from '../components/ui/nativeGlass';
import { useReduceTransparency } from '../hooks/useReduceTransparency';
import { haptic } from '../utils/haptics';
import { BACKDROP, COVERS, FOLDER_STATES, MEMBERS, type MockLeague } from './designLabMocks';
import { isEligible, selectFolderArtwork, type ArtworkCandidate, type RoundStatus } from './artworkSelection';

const GUTTER = layoutTokens.screenGutter;

type EmptyVariant = 'members' | 'empty' | 'branded';
const EMPTY_VARIANTS: EmptyVariant[] = ['members', 'empty', 'branded'];
const EMPTY_LABELS = ['Portraits', 'A · Empty', 'B · Branded'];

const MODE_LABEL: Record<GlassMode, string> = {
  native: 'NATIVE LIQUID GLASS',
  blur: 'FALLBACK · BlurView (pre-iOS 26)',
  translucent: 'FALLBACK · translucent (Android-style)',
  opaque: 'FALLBACK · opaque (Reduce Transparency)',
};

export default function DesignLab() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width: screenW } = useWindowDimensions();

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // The header sits in a top-edge SafeAreaView OUTSIDE the ScrollView, so it
  // is always below the status bar / Dynamic Island and never scrolls away;
  // content scrolls underneath the opaque header, not under the status bar.
  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.devTag}>DEVELOPMENT ONLY · MOCK DATA</Text>
            <Text style={styles.title}>Riff Design Lab</Text>
          </View>
          <Pressable onPress={close} hitSlop={12} style={styles.closeBtn} accessibilityLabel="Close Design Lab">
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>
      </SafeAreaView>
      <ScrollView
        style={styles.body}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: insets.bottom + 60 }}
        showsVerticalScrollIndicator={false}
      >
        <Diagnostics />
        <GlassSection screenW={screenW} />
        <FolderSection screenW={screenW} />
        <EmptyStateSection screenW={screenW} />
        <PersistenceSection screenW={screenW} />
        <MotionSection screenW={screenW} />
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Diagnostics                                                          */
/* ------------------------------------------------------------------ */

function Diagnostics() {
  const d = getGlassDiagnostics();
  const autoMode = useGlassMode('auto');
  const reduceTransparency = useReduceTransparency();
  const reduceMotion = useReducedMotion();
  const fmt = (v: boolean | null) => (v === null ? 'n/a' : v ? 'yes' : 'no');
  return (
    <Section title="Device & rendering mode">
      <View style={[styles.diagCard, autoMode === 'native' ? styles.diagNative : styles.diagFallback]}>
        <Text style={styles.diagHeadline}>{MODE_LABEL[autoMode]}</Text>
        <Text style={styles.diagSub}>Active mode for GlassSurface in automatic mode on this device.</Text>
      </View>
      <View style={styles.diagGrid}>
        <Row k="Platform" v={`${Platform.OS} ${String(Platform.Version)}`} />
        <Row k="Glass native module linked" v={fmt(d.moduleLinked)} />
        <Row k="isLiquidGlassAvailable()" v={fmt(d.liquidGlassAvailable)} />
        <Row k="isGlassEffectAPIAvailable()" v={fmt(d.glassApiAvailable)} />
        <Row k="Reduce Transparency" v={fmt(reduceTransparency)} />
        <Row k="Reduce Motion" v={fmt(reduceMotion)} />
        <Row k="League folder mode" v={resolveFolderMode('auto', reduceTransparency)} />
      </View>
    </Section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowK}>{k}</Text>
      <Text style={styles.rowV}>{v}</Text>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Glass surfaces                                                       */
/* ------------------------------------------------------------------ */

function GlassSample({
  label,
  height = 84,
  ...props
}: GlassSurfaceProps & { label: string; height?: number }) {
  const actual = useGlassMode(props.mode ?? 'auto');
  return (
    <GlassSurface {...props} style={[{ height }, props.style]} contentStyle={styles.sampleContent}>
      <Text style={styles.sampleLabel}>{label}</Text>
      <Text style={styles.sampleMode}>{MODE_LABEL[actual]}</Text>
    </GlassSurface>
  );
}

function GlassControls({ onImage }: { onImage: boolean }) {
  const mode = useGlassMode('auto');
  return (
    <View style={[styles.controlsRow, styles.controlsInStage]}>
      <GlassSurface radius={999} interactive style={styles.pillSample} contentStyle={styles.pillInner}>
        <Ionicons name="musical-notes" size={16} color={colors.textPrimary} />
        <Text style={styles.pillText}>Glass pill</Text>
      </GlassSurface>
      {(['heart-outline', 'share-outline', 'add'] as const).map((icon) => (
        <PressableScale key={icon} haptic="tap" accessibilityLabel={icon}>
          <GlassSurface radius={22} interactive style={styles.circle} contentStyle={styles.circleInner}>
            <Ionicons name={icon} size={20} color={icon === 'add' ? colors.accent : colors.textPrimary} />
          </GlassSurface>
        </PressableScale>
      ))}
      <Text style={[styles.inlineMode, onImage && { color: '#fff' }]}>{mode}</Text>
    </View>
  );
}

function GlassSection({ screenW }: { screenW: number }) {
  const inner = screenW - GUTTER * 2;
  return (
    <Section title="Glass surfaces">
      <Text style={styles.caption}>Over colourful imagery</Text>
      <View style={[styles.imageStage, { width: inner }]}>
        <RNImage source={BACKDROP} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.stageGrid}>
          <GlassSample label="Native Liquid Glass (regular)" mode="native" />
          <GlassSample label="Clear glass" mode="native" tint="clear" />
          <GlassSample label="Light frosted (BlurView)" mode="blur" tint="light" />
          <GlassSample label="Purple-tinted" tint="accent" />
          <GlassControls onImage />
        </View>
      </View>

      <Text style={styles.caption}>Over pure white</Text>
      <View style={[styles.stageGrid, { paddingHorizontal: GUTTER }]}>
        <GlassSample label="Automatic (this device)" />
        <GlassSample label="Neutral translucent" mode="translucent" />
        <GlassSample label="Layered shadow (lg)" shadow="lg" />
        <GlassSample label="Purple-tinted" tint="accent" />
        <GlassControls onImage={false} />
      </View>

      <Text style={styles.caption}>Forced fallbacks (for comparison)</Text>
      <View style={[styles.imageStage, { width: inner }]}>
        <RNImage source={BACKDROP} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.stageGrid}>
          <GlassSample label="Older iOS fallback" mode="blur" />
          <GlassSample label="Reduce Transparency fallback" mode="opaque" />
          <GlassSample label="Android fallback" mode="translucent" />
        </View>
      </View>
      <Text style={styles.note}>
        Each label shows the mode that actually rendered. A sample requesting native glass on a device without
        Liquid Glass reports its fallback — native glass is never simulated.
      </Text>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* League folder                                                        */
/* ------------------------------------------------------------------ */

const WIDTH_PRESETS: { label: string; w: number | null }[] = [
  { label: 'This phone', w: null },
  { label: 'SE / mini', w: 375 },
  { label: '6.1″', w: 393 },
  { label: 'Pro Max', w: 440 },
];

function FolderSection({ screenW }: { screenW: number }) {
  const [preset, setPreset] = useState<number | null>(null);
  const [mode, setMode] = useState<'auto' | FolderRenderMode>('auto');
  const [rotation, setRotation] = useState(FOLDER_DEFAULTS.sideRotation);
  const [tabDrop, setTabDrop] = useState(FOLDER_DEFAULTS.tabDropRatio);
  const [coverRatio, setCoverRatio] = useState(FOLDER_DEFAULTS.coverRatio);
  const [emptyVariant, setEmptyVariant] = useState<EmptyVariant>('members');
  const [layers, setLayers] = useState<FolderDebugLayers>({ blur: true, tint: true, sheen: true, edge: true });

  const deviceW = preset ?? screenW;
  const W = deviceW - GUTTER * 2;
  const geometry = { sideRotation: rotation, tabDropRatio: tabDrop, coverRatio };
  const L = computeFolderLayout({ width: W, ...geometry });
  const pillW = Math.min(W, Math.round(L.front.width * 1.08));
  const pillMode = mode === 'auto' ? 'auto' : mode;

  return (
    <Section title="League folder">
      <Segmented
        options={WIDTH_PRESETS.map((p) => p.label)}
        value={WIDTH_PRESETS.findIndex((p) => p.w === preset)}
        onChange={(i) => setPreset(WIDTH_PRESETS[i].w)}
      />
      <Segmented
        options={['auto', 'blur', 'translucent', 'opaque']}
        value={['auto', 'blur', 'translucent', 'opaque'].indexOf(mode)}
        onChange={(i) => setMode((['auto', 'blur', 'translucent', 'opaque'] as const)[i])}
      />
      <Segmented
        options={EMPTY_LABELS}
        value={EMPTY_VARIANTS.indexOf(emptyVariant)}
        onChange={(i) => setEmptyVariant(EMPTY_VARIANTS[i])}
      />
      <Text style={styles.caption}>Layer isolation (front glass)</Text>
      <View style={styles.layerRow}>
        {(Object.keys(layers) as (keyof FolderDebugLayers)[]).map((k) => (
          <View key={k} style={styles.layerToggle}>
            <Text style={styles.rowK}>{k}</Text>
            <Switch
              value={layers[k]}
              onValueChange={(v) => setLayers((l) => ({ ...l, [k]: v }))}
              trackColor={{ true: colors.accent }}
            />
          </View>
        ))}
      </View>
      <Stepper label="Side rotation" value={`${rotation}°`} onDec={() => setRotation(Math.max(8, rotation - 2))} onInc={() => setRotation(Math.min(30, rotation + 2))} />
      <Stepper label="Front step" value={tabDrop.toFixed(2)} onDec={() => setTabDrop(Math.max(0.12, +(tabDrop - 0.03).toFixed(2)))} onInc={() => setTabDrop(Math.min(0.45, +(tabDrop + 0.03).toFixed(2)))} />
      <Stepper label="Cover size" value={coverRatio.toFixed(2)} onDec={() => setCoverRatio(Math.max(0.5, +(coverRatio - 0.02).toFixed(2)))} onInc={() => setCoverRatio(Math.min(0.78, +(coverRatio + 0.02).toFixed(2)))} />
      <Text style={styles.note}>
        Simulated device width {deviceW}pt → composition {W}pt, front panel {L.front.width}pt, cover {L.coverSize}pt.
        {deviceW > screenW ? ' Wider than this phone: scroll sideways.' : ''}
      </Text>

      <ScrollView horizontal scrollEnabled={deviceW > screenW} showsHorizontalScrollIndicator={false}>
        <View style={{ width: Math.max(deviceW, screenW), paddingHorizontal: GUTTER }}>
          {FOLDER_STATES.map((lg) => (
            <FolderExample
              key={lg.key}
              lg={lg}
              width={W}
              pillW={pillW}
              geometry={geometry}
              mode={mode}
              pillMode={pillMode}
              emptyVariant={emptyVariant}
              debugLayers={layers}
            />
          ))}
        </View>
      </ScrollView>
    </Section>
  );
}

function FolderExample({
  lg,
  width,
  pillW,
  geometry,
  mode,
  pillMode,
  emptyVariant,
  debugLayers,
}: {
  lg: MockLeague;
  width: number;
  pillW: number;
  geometry: object;
  mode: 'auto' | FolderRenderMode;
  pillMode: GlassSurfaceProps['mode'];
  emptyVariant: EmptyVariant;
  debugLayers: FolderDebugLayers;
}) {
  return (
    <View style={styles.folderBlock}>
      <Text style={styles.caption}>{lg.caption}</Text>
      <PressableScale scaleTo={0.98} onPress={() => {}} accessibilityLabel={`Open ${lg.name} (preview)`}>
        <LeagueFolder
          width={width}
          name={lg.name}
          statusLabel={lg.statusLabel}
          theme={lg.theme}
          roundLabel={lg.roundLabel}
          standingLabel={lg.standingLabel}
          members={lg.members}
          memberCount={lg.memberCount}
          artwork={lg.artwork}
          emptyVariant={emptyVariant}
          debugLayers={debugLayers}
          geometry={geometry}
          mode={mode}
        />
      </PressableScale>
      <LeagueProgressPill
        width={pillW}
        placeLabel={lg.placeLabel}
        progress={lg.progress}
        points={lg.points}
        leading={lg.leading}
        mode={pillMode}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state A / B                                                    */
/* ------------------------------------------------------------------ */

function EmptyStateSection({ screenW }: { screenW: number }) {
  const W = screenW - GUTTER * 2;
  const L = computeFolderLayout({ width: W });
  const pillW = Math.min(W, Math.round(L.front.width * 1.08));
  const lg = FOLDER_STATES[0];

  const portraitCases: { count: number; total?: number; caption: string }[] = [
    { count: 1, caption: '1 member — one upright portrait' },
    { count: 2, caption: '2 members — slightly angled outward (±10°)' },
    { count: 3, caption: '3 members — one upright row (includes a missing photo)' },
    { count: 4, caption: '4 members — 2 + 2' },
    { count: 5, caption: '5 members — 3 + 2' },
    { count: 6, caption: '6 members — 3 + 3' },
    { count: 12, caption: '12 members — six portraits; +N only in the avatar stack' },
  ];

  return (
    <>
      <Section title="Pre-start: member portraits">
        <Text style={styles.note}>
          Shown until the league has eligible song artwork: one shared white card, identical to a single album
          cover in size and position, holding up to six oval portraits. The overflow count stays in the
          circular avatar stack inside the folder.
        </Text>
        {portraitCases.map((c) => {
          const members = MEMBERS.slice(0, c.count);
          return (
            <View key={c.count} style={styles.folderBlock}>
              <Text style={styles.caption}>{c.caption}</Text>
              <LeagueFolder
                width={W}
                name={c.count === 1 ? 'Just Me For Now' : 'Friday Night Vibes'}
                statusLabel={lg.statusLabel}
                theme={lg.theme}
                roundLabel={lg.roundLabel}
                standingLabel={lg.standingLabel}
                members={members}
                memberCount={c.count}
                artwork={[]}
                emptyVariant="members"
                style={{ marginHorizontal: GUTTER }}
              />
              <LeagueProgressPill width={pillW} placeLabel="" progress={0} points={0} />
            </View>
          );
        })}
      </Section>

      <Section title="Empty league: alternatives A / B">
        {(['empty', 'branded'] as const).map((v) => (
          <View key={v} style={styles.folderBlock}>
            <Text style={styles.caption}>
              {v === 'empty' ? 'A · Completely empty folder' : 'B · Branded Riff cover — "Waiting for the music."'}
            </Text>
            <LeagueFolder
              width={W}
              name={lg.name}
              statusLabel={lg.statusLabel}
              theme={lg.theme}
              roundLabel={lg.roundLabel}
              standingLabel={lg.standingLabel}
              members={lg.members}
              artwork={[]}
              emptyVariant={v}
              style={{ marginHorizontal: GUTTER }}
            />
            <LeagueProgressPill width={pillW} placeLabel="" progress={0} points={0} />
          </View>
        ))}
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Artwork persistence across rounds (mock)                             */
/* ------------------------------------------------------------------ */

interface SimState {
  round: number;
  status: RoundStatus;
  subs: ArtworkCandidate<number>[];
  nextCover: number;
  clock: number;
}

const SIM_START: SimState = { round: 1, status: 'submission', subs: [], nextCover: 0, clock: 0 };
const TOTAL_ROUNDS = 8;

function PersistenceSection({ screenW }: { screenW: number }) {
  const [sim, setSim] = useState<SimState>(SIM_START);
  const [emptyVariant, setEmptyVariant] = useState<EmptyVariant>('members');
  const W = screenW - GUTTER * 2;

  // Candidates carry their round's *current* status, so advancing the round
  // re-evaluates eligibility exactly as live data would.
  const candidates = sim.subs.map((c) => ({
    ...c,
    roundStatus: c.roundNumber === sim.round ? sim.status : ('completed' as RoundStatus),
  }));
  const artwork = selectFolderArtwork(candidates);
  const eligibleCount = candidates.filter(isEligible).length;
  const hiddenNow = candidates.filter((c) => !isEligible(c)).length;

  const submit = () =>
    setSim((s) => {
      if (s.status !== 'submission') return s;
      const sub: ArtworkCandidate<number> = {
        id: `sub-${s.clock}`,
        roundNumber: s.round,
        roundStatus: s.status,
        submittedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, s.clock)).toISOString(),
        cover: COVERS[s.nextCover % COVERS.length],
      };
      return { ...s, subs: [...s.subs, sub], nextCover: s.nextCover + 1, clock: s.clock + 1 };
    });

  const advance = () =>
    setSim((s) => {
      if (s.status === 'submission') return { ...s, status: 'voting' };
      if (s.status === 'voting') return { ...s, status: 'completed' };
      if (s.round >= TOTAL_ROUNDS) return s;
      return { ...s, round: s.round + 1, status: 'submission' };
    });

  const advanceLabel =
    sim.status === 'submission'
      ? 'Open voting'
      : sim.status === 'voting'
        ? 'Complete round'
        : sim.round >= TOTAL_ROUNDS
          ? 'League finished'
          : `Start round ${sim.round + 1}`;

  return (
    <Section title="Artwork persistence (mock)">
      <Text style={styles.note}>
        Starts with member portraits. Shows the 3 most recent eligible submissions across the league once any
        exist. Songs become eligible when their round opens voting (anonymous) — never during the submission
        phase. A new round keeps the existing artwork. Try: + New submission → Open voting.
      </Text>
      <View style={styles.simStatus}>
        <Text style={styles.simStatusText}>
          Round {sim.round} of {TOTAL_ROUNDS} · {sim.status}
        </Text>
        <Text style={styles.sampleMode}>
          {eligibleCount} eligible · {hiddenNow} hidden (submission phase) · showing {artwork.length}
        </Text>
      </View>
      <View style={styles.simControls}>
        <Pressable
          onPress={submit}
          disabled={sim.status !== 'submission'}
          style={[styles.simBtn, sim.status !== 'submission' && styles.simBtnOff]}
        >
          <Text style={styles.simBtnText}>+ New submission</Text>
        </Pressable>
        <Pressable onPress={advance} style={[styles.simBtn, styles.simBtnPrimary]}>
          <Text style={[styles.simBtnText, { color: colors.onAccent }]}>{advanceLabel}</Text>
        </Pressable>
        <Pressable onPress={() => setSim(SIM_START)} style={styles.simBtn}>
          <Text style={styles.simBtnText}>Reset</Text>
        </Pressable>
      </View>
      <Segmented
        options={EMPTY_LABELS}
        value={EMPTY_VARIANTS.indexOf(emptyVariant)}
        onChange={(i) => setEmptyVariant(EMPTY_VARIANTS[i])}
      />
      <LeagueFolder
        width={W}
        name="Persistence Preview"
        statusLabel={sim.status === 'submission' ? 'Submission open' : sim.status === 'voting' ? 'Voting open' : 'Round complete'}
        theme={`Mock theme for round ${sim.round}`}
        roundLabel={`Round ${sim.round} of ${TOTAL_ROUNDS}`}
        standingLabel={`${sim.subs.length} total submissions`}
        members={MEMBERS.slice(0, 5)}
        artwork={artwork}
        emptyVariant={emptyVariant}
        style={{ marginHorizontal: GUTTER }}
      />
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Motion & haptics                                                     */
/* ------------------------------------------------------------------ */

function MotionSection({ screenW }: { screenW: number }) {
  const [hapticsOn, setHapticsOn] = useState(true);
  const [count, setCount] = useState(3);
  const [replay, setReplay] = useState(0);
  const reduceMotion = useReducedMotion();
  const W = screenW - GUTTER * 2;

  return (
    <Section title="Motion & haptics">
      <View style={styles.switchRow}>
        <Text style={styles.rowK}>Haptic feedback in demos</Text>
        <Switch value={hapticsOn} onValueChange={setHapticsOn} trackColor={{ true: colors.accent }} />
      </View>
      <Text style={styles.note}>
        Reduce Motion is {reduceMotion ? 'ON — presses dim instead of scaling; artwork moves without animation' : 'off'}.
        Toggle it in Settings › Accessibility › Motion to compare.
      </Text>

      <Text style={styles.caption}>Press & release spring</Text>
      <PressableScale haptic={hapticsOn ? 'tap' : false} onPress={() => {}} style={styles.pressCard}>
        <Text style={styles.pressText}>Press and hold me</Text>
        <Text style={styles.sampleMode}>scale 0.96 · spring release</Text>
      </PressableScale>

      <Text style={styles.caption}>Glass buttons</Text>
      <View style={styles.controlsRow}>
        <PressableScale haptic={hapticsOn ? 'press' : false} onPress={() => {}}>
          <GlassSurface radius={999} interactive shadow="md" contentStyle={styles.bigPill}>
            <Text style={styles.pillText}>Primary glass button</Text>
          </GlassSurface>
        </PressableScale>
        <PressableScale haptic={hapticsOn ? 'selection' : false} onPress={() => {}}>
          <GlassSurface radius={26} interactive shadow="md" style={styles.bigCircle} contentStyle={styles.circleInner}>
            <Ionicons name="heart" size={22} color={colors.accent} />
          </GlassSurface>
        </PressableScale>
      </View>

      <Text style={styles.caption}>Haptic vocabulary</Text>
      <View style={styles.hapticRow}>
        {(['tap', 'press', 'selection', 'success', 'warning', 'error'] as const).map((k) => (
          <PressableScale key={k} onPress={() => hapticsOn && haptic(k)} style={styles.hapticChip}>
            <Text style={styles.hapticText}>{k}</Text>
          </PressableScale>
        ))}
      </View>

      <Text style={styles.caption}>Artwork count transitions & entrance</Text>
      <Segmented
        options={['0', '1', '2', '3']}
        value={count}
        onChange={(i) => {
          setCount(i);
          if (hapticsOn) haptic('selection');
        }}
      />
      <Pressable onPress={() => setReplay((r) => r + 1)} style={styles.replayBtn}>
        <Ionicons name="refresh" size={14} color={colors.accent} />
        <Text style={styles.replayText}>Replay entrance</Text>
      </Pressable>
      <LeagueFolder
        key={replay}
        width={W}
        name="Animation Preview"
        statusLabel="Voting open"
        theme="Transitions between 0–3 covers"
        roundLabel="Round 3 of 8"
        standingLabel="2 pts behind"
        members={MEMBERS.slice(0, 4)}
        artwork={[COVERS[2], COVERS[0], COVERS[4]].slice(0, count)}
        style={{ marginHorizontal: GUTTER }}
      />
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Small lab-only controls                                              */
/* ------------------------------------------------------------------ */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Segmented({ options, value, onChange }: { options: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o, i) => (
        <Pressable key={o} onPress={() => onChange(i)} style={[styles.segment, i === value && styles.segmentOn]}>
          <Text style={[styles.segmentText, i === value && styles.segmentTextOn]} numberOfLines={1}>
            {o}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Stepper({ label, value, onDec, onInc }: { label: string; value: string; onDec: () => void; onInc: () => void }) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.rowK}>{label}</Text>
      <View style={styles.stepperCtrls}>
        <Pressable onPress={onDec} hitSlop={8} style={styles.stepBtn}>
          <Ionicons name="remove" size={16} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.stepValue}>{value}</Text>
        <Pressable onPress={onInc} hitSlop={8} style={styles.stepBtn}>
          <Ionicons name="add" size={16} color={colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerSafe: {
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    zIndex: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 10 },
  body: { flex: 1 },
  devTag: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.accent },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.8, color: colors.textPrimary },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: 28 },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    paddingHorizontal: GUTTER,
    marginBottom: 10,
  },
  caption: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.textSecondary,
    paddingHorizontal: GUTTER,
    marginTop: 14,
    marginBottom: 8,
  },
  note: { fontSize: 12, color: colors.textTertiary, paddingHorizontal: GUTTER, marginTop: 8, lineHeight: 17 },
  diagCard: { marginHorizontal: GUTTER, borderRadius: 14, padding: 14 },
  diagNative: { backgroundColor: 'rgba(16,185,129,0.12)' },
  diagFallback: { backgroundColor: 'rgba(245,158,11,0.14)' },
  diagHeadline: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  diagSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  diagGrid: { marginHorizontal: GUTTER, marginTop: 10 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowK: { fontSize: 13, color: colors.textSecondary },
  rowV: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  imageStage: { alignSelf: 'center', borderRadius: 20, overflow: 'hidden', paddingVertical: 14 },
  stageGrid: { paddingHorizontal: 14, gap: 12 },
  sampleContent: { padding: 14, justifyContent: 'center' },
  sampleLabel: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  sampleMode: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4, color: colors.textSecondary, marginTop: 3 },
  controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: GUTTER },
  pillSample: { height: 44 },
  pillInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16 },
  pillText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  circle: { width: 44, height: 44 },
  circleInner: { alignItems: 'center', justifyContent: 'center' },
  controlsInStage: { paddingHorizontal: 0 },
  inlineMode: { fontSize: 10, fontWeight: '700', color: colors.textTertiary },
  folderBlock: { marginBottom: 28 },
  segmented: {
    flexDirection: 'row',
    marginHorizontal: GUTTER,
    marginBottom: 8,
    backgroundColor: colors.surface2,
    borderRadius: 10,
    padding: 3,
  },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.bg, boxShadow: '0 1px 3px rgba(0,0,0,0.12)' },
  segmentText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  segmentTextOn: { color: colors.textPrimary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: GUTTER,
    paddingVertical: 4,
  },
  stepperCtrls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 40, textAlign: 'center', fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: GUTTER,
  },
  pressCard: {
    marginHorizontal: GUTTER,
    padding: 20,
    borderRadius: 20,
    backgroundColor: colors.surface,
    boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
  },
  pressText: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  bigPill: { height: 52, paddingHorizontal: 24, justifyContent: 'center' },
  bigCircle: { width: 52, height: 52 },
  hapticRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: GUTTER },
  hapticChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface2 },
  hapticText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginHorizontal: GUTTER,
    marginBottom: 8,
  },
  replayText: { fontSize: 13, fontWeight: '700', color: colors.accent },
  layerRow: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: GUTTER, gap: 6, marginBottom: 6 },
  layerToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '47%' },
  simStatus: { marginHorizontal: GUTTER, marginTop: 10, marginBottom: 8 },
  simStatusText: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, textTransform: 'capitalize' },
  simControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: GUTTER, marginBottom: 10 },
  simBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.surface2 },
  simBtnPrimary: { backgroundColor: colors.accent },
  simBtnOff: { opacity: 0.4 },
  simBtnText: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
});
