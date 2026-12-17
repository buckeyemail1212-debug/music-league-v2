import React from 'react';
import { StyleSheet, View } from 'react-native';
import MaskedView from '@react-native-masked-view/masked-view';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useGlassMode } from './GlassSurface';

/**
 * Stationary, very light frosted strip behind the status bar, ending just
 * below the Dynamic Island / notch, for pages whose content (including their
 * header) scrolls underneath it. Over the white page it is invisible; it
 * only shows as a soft frost when content passes beneath.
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
  intensity = 10,
  fade = 34,
  whiteness = 0.3,
  extent = 0.84,
}: {
  topInset: number;
  intensity?: number;
  /** Length of the fade-out at the bottom of the strip, in points. */
  fade?: number;
  /**
   * Where the strip ends, as a fraction of the top safe area. 0.84 ends just
   * below the Dynamic Island (island bottom ≈ 48pt of a 59pt inset) and just
   * below the notch on notched iPhones — never past the safe area.
   */
  extent?: number;
  /** Translucent white wash inside the same mask (0–1). Keeps the strip light over dark content. */
  whiteness?: number;
}) {
  const mode = useGlassMode('auto');
  const H = Math.max(1, Math.round(topInset * extent));
  const solid = Math.max(0, (H - fade) / H);

  // Gradual dissolve over the last `fade` points (most of the strip): an
  // ease-in-out curve sampled finely so no step or edge is visible.
  const STEPS = 16;
  const locations: number[] = [0];
  const alphas: number[] = [1];
  for (let k = 0; k <= STEPS; k++) {
    const u = k / STEPS;
    const eased = u * u * u * (u * (u * 6 - 15) + 10); // smootherstep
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

  const peak = mode === 'opaque' ? 1 : 0.85;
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
