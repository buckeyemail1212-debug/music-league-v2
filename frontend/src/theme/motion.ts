import { ReduceMotion, type WithSpringConfig } from 'react-native-reanimated';

// Spring presets for Reanimated's withSpring. Every preset respects the
// system Reduce Motion setting (animations jump to their end value).
const spring = (c: WithSpringConfig): WithSpringConfig => ({
  reduceMotion: ReduceMotion.System,
  ...c,
});

export const motion = {
  spring: {
    // Press-in: quick and firm, minimal overshoot.
    press: spring({ damping: 20, stiffness: 420, mass: 0.6 }),
    // Release: slightly looser for a natural settle.
    release: spring({ damping: 14, stiffness: 260, mass: 0.7 }),
    // General-purpose UI movement (sheets, cards).
    gentle: spring({ damping: 20, stiffness: 180, mass: 1 }),
    // Snappy toggles and selection changes.
    snappy: spring({ damping: 22, stiffness: 320, mass: 0.8 }),
    // Playful overshoot for celebratory moments (use sparingly).
    bouncy: spring({ damping: 12, stiffness: 220, mass: 0.9 }),
  },
  duration: {
    fast: 150,
    base: 220,
    slow: 320,
  },
  pressScale: {
    subtle: 0.98,
    default: 0.96,
    strong: 0.92,
  },
} as const;

export type SpringPreset = keyof typeof motion.spring;
