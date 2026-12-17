import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { glass, borderWidth, type GlassTint } from '../../theme/glass';
import { radius as radii } from '../../theme/radius';
import { shadows, type ShadowLevel } from '../../theme/shadows';
import { useReduceTransparency } from '../../hooks/useReduceTransparency';
import { getNativeGlass } from './nativeGlass';

export type GlassMode = 'native' | 'blur' | 'translucent' | 'opaque';

export interface GlassSurfaceProps extends Omit<ViewProps, 'style'> {
  children?: React.ReactNode;
  /** Outer container style: size, margin, position. */
  style?: StyleProp<ViewStyle>;
  /** Inner content style: padding, layout of children. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Corner radius. Defaults to radius.lg. */
  radius?: number;
  /** Glass tint. 'clear' is the most see-through; 'accent' adds Riff purple. */
  tint?: GlassTint;
  /** Override the tint color (fallback fill and native tintColor). */
  tintColor?: string;
  /**
   * Shadow level. Defaults to 'sm' for fallback glass and none for native
   * Liquid Glass (which draws its own depth); pass explicitly to force one.
   */
  shadow?: ShadowLevel;
  /** Thin translucent border on fallback glass. Default true. */
  bordered?: boolean;
  /** Top-edge sheen on fallback glass. Default true. */
  highlight?: boolean;
  /** Blur intensity for the iOS BlurView fallback. */
  intensity?: number;
  /** Native Liquid Glass reacts to touches. */
  interactive?: boolean;
  /** Force a rendering mode (mainly for previews/testing). 'auto' by default. */
  mode?: 'auto' | GlassMode;
}

export function resolveGlassMode(requested: GlassSurfaceProps['mode'], reduceTransparency: boolean): GlassMode {
  if (requested && requested !== 'auto') {
    // A forced 'native' still falls back if the device can't do it.
    if (requested === 'native' && !getNativeGlass()) return Platform.OS === 'ios' ? 'blur' : 'translucent';
    return requested;
  }
  if (reduceTransparency) return 'opaque';
  if (getNativeGlass()) return 'native';
  if (Platform.OS === 'ios') return 'blur';
  return 'translucent';
}

function fallbackFill(mode: GlassMode, tint: GlassTint, tintColor?: string): string {
  if (tintColor) return tintColor;
  if (mode === 'opaque') return tint === 'accent' ? '#F3EDFF' : glass.fill.opaque;
  if (mode === 'translucent') return tint === 'accent' ? 'rgba(243,237,255,0.92)' : glass.fill.android;
  return glass.fill[tint];
}

/** The mode a GlassSurface with this `mode` prop actually renders in. */
export function useGlassMode(requested: GlassSurfaceProps['mode'] = 'auto'): GlassMode {
  const reduceTransparency = useReduceTransparency();
  return resolveGlassMode(requested, reduceTransparency);
}

/**
 * A rounded glass container.
 *  - iOS 26+ (built with Xcode 26): native Liquid Glass via expo-glass-effect.
 *  - Older iOS: BlurView + tint + top sheen + thin bright border.
 *  - Android: translucent white fill (no live blur, for performance).
 *  - Reduce Transparency on: opaque surface with a hairline border.
 */
export default function GlassSurface({
  children,
  style,
  contentStyle,
  radius = radii.lg,
  tint = 'regular',
  tintColor,
  shadow,
  bordered = true,
  highlight = true,
  intensity = glass.blurIntensity.regular,
  interactive = false,
  mode: requestedMode = 'auto',
  ...rest
}: GlassSurfaceProps) {
  const mode = useGlassMode(requestedMode);
  const shadowLevel: ShadowLevel = shadow ?? (mode === 'native' ? 'none' : 'sm');
  const outer: ViewStyle = { borderRadius: radius, boxShadow: [...shadows[shadowLevel]] };

  if (mode === 'native') {
    const { GlassView } = getNativeGlass()!;
    return (
      <View style={[outer, style]} {...rest}>
        <GlassView
          style={[styles.fill, { borderRadius: radius }, contentStyle]}
          glassEffectStyle={tint === 'clear' ? 'clear' : 'regular'}
          tintColor={tintColor ?? (tint === 'accent' ? glass.nativeTint.accent : undefined)}
          isInteractive={interactive}
          colorScheme="light"
        >
          {children}
        </GlassView>
      </View>
    );
  }

  const fill = fallbackFill(mode, tint, tintColor);
  const borderColor =
    mode === 'opaque' || mode === 'translucent'
      ? glass.border.hairline
      : tint === 'accent'
        ? glass.border.accent
        : glass.border.light;

  return (
    <View style={[outer, style]} {...rest}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {mode === 'blur' && (
          <BlurView intensity={intensity} tint={glass.blurTint} style={StyleSheet.absoluteFill} />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
        {highlight && mode !== 'opaque' && (
          <LinearGradient
            colors={[glass.highlight.top, glass.highlight.bottom]}
            style={styles.sheen}
          />
        )}
      </View>
      {bordered && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: radius, borderWidth: borderWidth.hairline, borderColor },
          ]}
        />
      )}
      <View style={[styles.fill, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flexGrow: 1,
  },
  sheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
});
