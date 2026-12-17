export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  xxxxl: 40,
  huge: 48,
} as const;

export type Spacing = keyof typeof spacing;

// Layout rhythm for redesigned screens.
export const layout = {
  screenGutter: 20,
  cardGap: 16,
  sectionGap: 28,
  cardPadding: 16,
} as const;
