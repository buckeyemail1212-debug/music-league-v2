import React from 'react';
import { StyleSheet, View } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlassMode } from './GlassSurface';

/**
 * Stationary frosted strip behind the status bar / top safe area, for pages
 * whose content (including their header) scrolls underneath it.
 *
 * One BlurView and one mask — nothing else blurs. The mask is opaque across
 * the safe area and then fades out along a smooth ease curve over `fade`
 * points. Keeping that fade short and free of kinks is what avoids the
 * "double image" band: inside a partially transparent mask the blurred copy
 * and the sharp content are both visible, so that zone must be small and
 * monotonic. The blur uses the brightest system style (extraLight) and a
 * translucent white wash inside the same mask, so dark records passing
 * underneath read as a light frosted fade rather than a grey band.
 *
 * Android: translucent white fade (no blur). Reduce Transparency: white fade.
 */
export default function TopSafeAreaBlur({
  topInset,
  intensity = 18,
  fade = 18,
  whiteness = 0.72,
}: {
  topInset: number;
  intensity?: number;
  /** Fade distance below the safe area, in points. */
  fade?: number;
  /** Translucent white wash inside the same mask (0–1). Keeps the strip light over dark content. */
  whiteness?: number;
}) {
  const mode = useGlassMode('auto');
  const H = Math.max(1, topInset + fade);
  const solid = topInset / H;

  // Smooth ease-in-out from opaque (end of the safe area) to transparent.
  const STEPS = 8;
  const locations: number[] = [0];
  const alphas: number[] = [1];
  for (let k = 0; k <= STEPS; k++) {
    const u = k / STEPS;
    const eased = u * u * (3 - 2 * u); // smoothstep
    locations.push(solid + (1 - solid) * u);
    alphas.push(1 - eased);
  }

  if (mode === 'native' || mode === 'blur') {
    return (
      <View style={[styles.wrap, { height: H }]} pointerEvents="none">
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={
            <LinearGradient
              colors={alphas.map((a) => `rgba(0,0,0,${a.toFixed(3)})`) as unknown as readonly [string, string, ...string[]]}
              locations={locations as unknown as readonly [number, number, ...number[]]}
              style={StyleSheet.absoluteFill}
            />
          }
        >
          <BlurView intensity={intensity} tint="extraLight" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(255,255,255,${whiteness})` }]} />
        </MaskedView>
      </View>
    );
  }

  const peak = mode === 'opaque' ? 1 : 0.94;
  return (
    <View style={[styles.wrap, { height: H }]} pointerEvents="none">
      <LinearGradient
        colors={alphas.map((a) => `rgba(255,255,255,${(a * peak).toFixed(3)})`) as unknown as readonly [string, string, ...string[]]}
        locations={locations as unknown as readonly [number, number, ...number[]]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
});
