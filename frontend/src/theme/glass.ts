import { StyleSheet } from 'react-native';
import { colors } from './colors';

// Glass / translucency tokens. Values are tuned for a pure-white background.
export const glass = {
  // expo-blur intensity (1-100) for the BlurView fallback (pre-iOS 26).
  blurIntensity: {
    subtle: 20,
    regular: 40,
    strong: 70,
  },
  // expo-blur material used for the iOS fallback. The "system…Light" materials
  // match the platform's own frosted look most closely.
  blurTint: 'systemThinMaterialLight',
  // Tint fills layered over the blur (or used alone where blur is unavailable).
  fill: {
    clear: 'rgba(255,255,255,0.18)',
    light: 'rgba(255,255,255,0.42)',
    regular: 'rgba(255,255,255,0.62)',
    accent: 'rgba(124,58,237,0.12)',
    // Android: no live blur, so a mostly-opaque white reads as frosted glass.
    android: 'rgba(255,255,255,0.88)',
    // Reduce Transparency: fully opaque.
    opaque: colors.bg,
  },
  // Native Liquid Glass tint colors (passed to GlassView.tintColor).
  nativeTint: {
    light: 'rgba(255,255,255,0.25)',
    accent: 'rgba(124,58,237,0.18)',
  },
  border: {
    // Bright edge that catches "light" on translucent surfaces.
    light: 'rgba(255,255,255,0.65)',
    // Neutral hairline so glass still separates from a white background.
    hairline: 'rgba(0,0,0,0.06)',
    accent: 'rgba(124,58,237,0.22)',
  },
  // Top-edge sheen gradient for frosted fallbacks.
  highlight: {
    top: 'rgba(255,255,255,0.70)',
    bottom: 'rgba(255,255,255,0)',
  },
} as const;

export const borderWidth = {
  hairline: StyleSheet.hairlineWidth,
  thin: 1,
  medium: 1.5,
  artwork: 3,
} as const;

export type GlassTint = 'clear' | 'light' | 'regular' | 'accent';
