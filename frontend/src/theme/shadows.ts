import type { BoxShadowValue } from 'react-native';

// Layered, soft shadows using the New Architecture `boxShadow` style prop
// (RN 0.81). Each level stacks a tight contact shadow with a wide ambient one,
// which reads as more realistic than a single blurred shadow.
//
// Usage: style={{ boxShadow: shadows.md }}
// Note: put the shadow on a view WITHOUT overflow: 'hidden' and clip the
// content in an inner view; outset shadows are drawn outside the border box.
type Shadow = readonly BoxShadowValue[];

const s = (
  offsetY: number,
  blurRadius: number,
  color: string,
  spreadDistance = 0,
): BoxShadowValue => ({ offsetX: 0, offsetY, blurRadius, spreadDistance, color });

export const shadows = {
  none: [] as Shadow,
  xs: [s(1, 2, 'rgba(0,0,0,0.06)')] as Shadow,
  sm: [s(1, 2, 'rgba(0,0,0,0.05)'), s(2, 8, 'rgba(0,0,0,0.06)')] as Shadow,
  md: [s(2, 4, 'rgba(0,0,0,0.04)'), s(8, 24, 'rgba(0,0,0,0.08)')] as Shadow,
  lg: [s(4, 8, 'rgba(0,0,0,0.04)'), s(16, 40, 'rgba(0,0,0,0.12)')] as Shadow,
  // Album artwork sitting on a surface: a little darker and closer.
  artwork: [s(2, 6, 'rgba(0,0,0,0.10)'), s(10, 24, 'rgba(0,0,0,0.16)')] as Shadow,
  // Subtle purple glow for primary accent elements.
  accentGlow: [s(8, 24, 'rgba(124,58,237,0.28)')] as Shadow,
} as const;

export type ShadowLevel = keyof typeof shadows;
