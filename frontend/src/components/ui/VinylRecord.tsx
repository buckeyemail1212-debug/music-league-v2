import React, { memo, useId, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

/**
 * A black vinyl record with the song's own artwork as the circular centre
 * label and a soft Riff-purple glow around its circumference.
 *
 * Rendering: one SVG for glow + disc + grooves + highlight (vector circles,
 * no blur, no box-shadow, no raster texture), one cached expo-image for the
 * label clipped to a circle by its rounded container, and a small spindle
 * hole on top. Everything is decorative: no touch handling and hidden from
 * accessibility — the parent owns interaction. Animate size with a parent
 * transform (scale) so the record, label and glow move as one object.
 */

export interface VinylTuning {
  /** Centre label diameter ÷ record diameter. */
  labelRatio: number;
  /** Peak glow opacity at the record's edge (0–1). */
  glowOpacity: number;
  /** Glow reach beyond the edge, as a fraction of the record radius. */
  glowSpread: number;
  /** Number of visible groove rings. 0 hides them. */
  grooves: number;
}

export const VINYL_DEFAULTS: VinylTuning = {
  labelRatio: 0.48,
  glowOpacity: 0.42,
  glowSpread: 0.22,
  grooves: 14,
};

export interface VinylRecordProps extends Partial<VinylTuning> {
  /** Record (disc) diameter in points. The glow extends beyond this. */
  size: number;
  /** Album artwork: URL or local asset. Missing/failed → Riff fallback label. */
  artwork?: string | number | null;
  style?: StyleProp<ViewStyle>;
}

// Existing Riff purple gradient values (used by the branded/vinyl covers).
const GLOW_INNER = colors.accent; // #7C3AED
const GLOW_OUTER = '#A78BFA';

/** Extra space the glow needs on each side of the disc, in points. */
export function vinylGlowPad(size: number, glowSpread = VINYL_DEFAULTS.glowSpread) {
  return Math.ceil((size / 2) * glowSpread) + 2;
}

function VinylRecord({
  size,
  artwork,
  labelRatio = VINYL_DEFAULTS.labelRatio,
  glowOpacity = VINYL_DEFAULTS.glowOpacity,
  glowSpread = VINYL_DEFAULTS.glowSpread,
  grooves = VINYL_DEFAULTS.grooves,
  style,
}: VinylRecordProps) {
  const [failed, setFailed] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ids = { glow: `vg${uid}`, disc: `vd${uid}`, sheen: `vs${uid}` };
  const R = size / 2;
  const pad = vinylGlowPad(size, glowSpread);
  const box = size + pad * 2;
  const c = box / 2;
  const glowR = R + pad;
  const edge = R / glowR; // gradient offset of the disc edge
  const labelD = Math.round(size * labelRatio);
  const labelR = labelD / 2;
  const holeD = Math.max(5, Math.round(size * 0.034));

  // Groove rings between the label edge and the outer lip.
  const inner = labelR + R * 0.06;
  const outer = R * 0.95;
  const rings: number[] = [];
  for (let i = 0; i < grooves; i++) rings.push(inner + ((outer - inner) * (i + 0.5)) / grooves);

  const hasArt = artwork != null && artwork !== '' && !failed;

  return (
    <View
      style={[{ width: box, height: box }, style]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={box} height={box}>
        <Defs>
          {/* Glow: transparent until just inside the edge (hidden by the
              disc), peaks at the circumference, fades to nothing. Purely
              radial, so it can never show a rectangular boundary. */}
          <RadialGradient id={ids.glow} cx={c} cy={c} r={glowR} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor={GLOW_INNER} stopOpacity={0} />
            <Stop offset={edge * 0.9} stopColor={GLOW_INNER} stopOpacity={0} />
            <Stop offset={edge} stopColor={GLOW_INNER} stopOpacity={glowOpacity} />
            <Stop offset={edge + (1 - edge) * 0.4} stopColor={GLOW_OUTER} stopOpacity={glowOpacity * 0.45} />
            <Stop offset={1} stopColor={GLOW_OUTER} stopOpacity={0} />
          </RadialGradient>
          {/* Disc body: near-black with a faint lift toward the middle. */}
          <RadialGradient id={ids.disc} cx={c} cy={c} r={R} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor="#1C1C21" />
            <Stop offset={0.7} stopColor="#111114" />
            <Stop offset={1} stopColor="#060607" />
          </RadialGradient>
          {/* Restrained diagonal sheen: two soft bands, like light across grooves. */}
          <SvgLinearGradient id={ids.sheen} x1={c - R} y1={c - R} x2={c + R} y2={c + R} gradientUnits="userSpaceOnUse">
            <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset={0.3} stopColor="#FFFFFF" stopOpacity={0.1} />
            <Stop offset={0.42} stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset={0.6} stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset={0.74} stopColor="#FFFFFF" stopOpacity={0.06} />
            <Stop offset={0.88} stopColor="#FFFFFF" stopOpacity={0} />
          </SvgLinearGradient>
        </Defs>
        {glowOpacity > 0 && <Circle cx={c} cy={c} r={glowR} fill={`url(#${ids.glow})`} />}
        <Circle cx={c} cy={c} r={R} fill={`url(#${ids.disc})`} />
        {rings.map((r, i) => (
          <Circle
            key={i}
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={i % 4 === 3 ? 0.09 : 0.045}
            strokeWidth={i % 4 === 3 ? 1 : 0.6}
          />
        ))}
        <Circle cx={c} cy={c} r={R} fill={`url(#${ids.sheen})`} />
        {/* Outer lip and the dark run-out ring around the label. */}
        <Circle cx={c} cy={c} r={R - 0.75} fill="none" stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={1} />
        <Circle cx={c} cy={c} r={labelR + R * 0.025} fill="#0A0A0C" />
      </Svg>

      {/* Centre label: the song's own artwork, cropped (not stretched) into a circle. */}
      <View
        style={[
          styles.label,
          { left: c - labelR, top: c - labelR, width: labelD, height: labelD, borderRadius: labelR },
        ]}
      >
        {hasArt ? (
          <Image
            source={typeof artwork === 'number' ? artwork : { uri: artwork as string }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={typeof artwork === 'string' ? artwork : undefined}
            transition={120}
            onError={() => setFailed(true)}
          />
        ) : (
          <>
            <LinearGradient
              colors={['#9F75F8', colors.accent, '#5B21B6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <Ionicons name="musical-notes" size={Math.round(labelD * 0.3)} color="rgba(255,255,255,0.85)" />
          </>
        )}
        {/* Faint inner edge so light artwork still reads as a pressed label. */}
        <View style={[StyleSheet.absoluteFill, styles.labelEdge, { borderRadius: labelR }]} />
      </View>

      {/* Spindle hole. */}
      <View
        style={[
          styles.hole,
          { left: c - holeD / 2, top: c - holeD / 2, width: holeD, height: holeD, borderRadius: holeD / 2 },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    position: 'absolute',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1D',
  },
  labelEdge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.35)',
  },
  hole: {
    position: 'absolute',
    backgroundColor: '#050506',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
});

export default memo(VinylRecord);
