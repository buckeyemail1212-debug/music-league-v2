// Corner radii for the visual-modernization design language.
// Rounded, organic shapes: prefer the larger steps for surfaces and cards.
export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 36,
  artwork: 12,
  pill: 999,
} as const;

export type Radius = keyof typeof radius;
