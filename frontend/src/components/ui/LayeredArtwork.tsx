import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../../theme/colors';
import { shadows, type ShadowLevel } from '../../theme/shadows';
import { motion } from '../../theme/motion';
import { rotatedHalfExtent } from './folderGeometry';

/** A remote URL or a local `require()` asset. */
export type ArtworkSource = string | number;

export interface LayeredArtworkProps {
  /** Artwork, hero first. Up to 3 are shown; null/empty entries are skipped. */
  sources: readonly (ArtworkSource | null | undefined)[];
  /** Centre cover side, in points. */
  coverSize: number;
  /** Side cover side. Default 0.94 × coverSize. */
  sideSize?: number;
  /** Horizontal distance of side covers from centre. Default 0.6 × coverSize. */
  sideOffset?: number;
  /** How far side covers sit below the centre cover. Default 0.2 × coverSize. */
  sideDrop?: number;
  /** Outward rotation of side covers, degrees. Default 20. */
  rotation?: number;
  /** Box width. Defaults to the width the covers need. */
  width?: number;
  /** Box height. Defaults to the height the covers need. */
  height?: number;
  /** Distance from the box top to the centre cover's top. Default 8. */
  top?: number;
  /** White frame width. Default 0.065 × coverSize. */
  frame?: number;
  /** Outer frame corner radius. Default 0.07 × coverSize. */
  radius?: number;
  shadow?: ShadowLevel;
  /** Entrance + count-change animations. Default true. Reduce Motion disables. */
  animated?: boolean;
  /**
   * With no artwork: render nothing ('hidden', default) or the Riff vinyl
   * cover ('vinyl') in the single-cover slot. The vinyl cover is never shown
   * alongside real art; the first real cover replaces it in place.
   */
  emptyBehavior?: 'hidden' | 'vinyl';
  style?: StyleProp<ViewStyle>;
}

interface Target {
  cx: number; // centre x within the box
  cy: number; // centre y within the box
  rot: number;
  scale: number; // relative to coverSize
  z: number;
}

/**
 * Framed album covers, arranged like photographs dropped in a folder.
 *  1 → one upright, centred cover.
 *  2 → two naturally overlapping covers, the hero in front.
 *  3 → hero upright in front; the other two behind, angled outward and lower.
 * Covers keep their identity across count changes and spring to new spots.
 */
export default function LayeredArtwork({
  sources,
  coverSize: C,
  sideSize,
  sideOffset,
  sideDrop,
  rotation = 20,
  width,
  height,
  top = 8,
  frame,
  radius,
  shadow = 'artwork',
  animated = true,
  emptyBehavior = 'hidden',
  style,
}: LayeredArtworkProps) {
  const reduceMotion = useReducedMotion();
  const S = sideSize ?? Math.round(C * 0.94);
  const off = sideOffset ?? Math.round(C * 0.6);
  const drop = sideDrop ?? Math.round(C * 0.2);
  const frameW = frame ?? Math.max(4, Math.round(C * 0.065));
  const outerR = radius ?? Math.max(8, Math.round(C * 0.07));

  const items = keyed(sources);
  const n = items.length;

  const naturalW = Math.ceil(2 * (off + rotatedHalfExtent(S, rotation))) + 4;
  const W = width ?? Math.max(C, naturalW);
  const H = height ?? Math.ceil(top + drop + S + C * 0.15);

  if (n === 0 && emptyBehavior === 'hidden') {
    return <View style={[{ width: W, height: H }, style]} pointerEvents="none" />;
  }

  const cx = W / 2;
  const cyHero = top + C / 2;
  const targets: Target[] =
    n <= 1
      ? [{ cx, cy: cyHero, rot: 0, scale: 1, z: 3 }]
      : n === 2
        ? [
            { cx: cx + C * 0.2, cy: cyHero + C * 0.03, rot: 5, scale: 1, z: 3 },
            { cx: cx - C * 0.22, cy: cyHero, rot: -8, scale: 0.96, z: 2 },
          ]
        : [
            { cx, cy: cyHero, rot: 0, scale: 1, z: 3 },
            { cx: cx - off, cy: top + drop + S / 2, rot: -rotation, scale: S / C, z: 1 },
            { cx: cx + off, cy: top + drop + S / 2, rot: rotation, scale: S / C, z: 2 },
          ];

  return (
    <View style={[{ width: W, height: H }, style]} pointerEvents="none">
      {n === 0 && (
        <Cover
          key="riff-vinyl-placeholder"
          source={null}
          size={C}
          target={targets[0]}
          frame={frameW}
          radius={outerR}
          shadow={shadow}
          animate={animated && !reduceMotion}
          delay={0}
        />
      )}
      {items.map((item, i) => (
        <Cover
          key={item.key}
          source={item.source}
          size={C}
          target={targets[i]}
          frame={frameW}
          radius={outerR}
          shadow={shadow}
          animate={animated && !reduceMotion}
          delay={i * 70}
        />
      ))}
    </View>
  );
}

function keyed(sources: LayeredArtworkProps['sources']) {
  const seen = new Map<string, number>();
  const out: { key: string; source: ArtworkSource }[] = [];
  for (const s of sources) {
    if (s == null || (typeof s === 'string' && !s.trim())) continue;
    const base = typeof s === 'number' ? `asset:${s}` : s;
    const k = seen.get(base) ?? 0;
    seen.set(base, k + 1);
    out.push({ key: `${base}#${k}`, source: s });
    if (out.length === 3) break;
  }
  return out;
}

function Cover({
  source,
  size,
  target,
  frame,
  radius,
  shadow,
  animate,
  delay,
}: {
  /** null renders the Riff vinyl placeholder cover. */
  source: ArtworkSource | null;
  size: number;
  target: Target;
  frame: number;
  radius: number;
  shadow: ShadowLevel;
  animate: boolean;
  delay: number;
}) {
  const [failed, setFailed] = useState(false);
  const x = useSharedValue(target.cx);
  const y = useSharedValue(animate ? target.cy + 14 : target.cy);
  const rot = useSharedValue(target.rot);
  const scale = useSharedValue(animate ? target.scale * 0.94 : target.scale);
  const opacity = useSharedValue(animate ? 0 : 1);

  // Entrance: rise, settle and fade in, staggered by position.
  useEffect(() => {
    if (!animate) return;
    opacity.value = withDelay(delay, withTiming(1, { duration: motion.duration.base }));
    y.value = withDelay(delay, withSpring(target.cy, motion.spring.gentle));
    scale.value = withDelay(delay, withSpring(target.scale, motion.spring.gentle));
    // Entrance runs once on mount; later moves are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Count changes: glide to the new arrangement (skipped on mount, where the
  // entrance animation above owns the motion).
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (!animate) {
      x.value = target.cx;
      y.value = target.cy;
      rot.value = target.rot;
      scale.value = target.scale;
      opacity.value = 1;
      return;
    }
    x.value = withSpring(target.cx, motion.spring.gentle);
    y.value = withSpring(target.cy, motion.spring.gentle);
    rot.value = withSpring(target.rot, motion.spring.gentle);
    scale.value = withSpring(target.scale, motion.spring.gentle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.cx, target.cy, target.rot, target.scale, animate]);

  const aStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: x.value - size / 2 },
      { translateY: y.value - size / 2 },
      { rotate: `${rot.value}deg` },
      { scale: scale.value },
    ],
  }));

  const inner = Math.max(2, Math.round(radius * 0.35));
  return (
    <Animated.View
      exiting={animate ? FadeOut.duration(motion.duration.fast) : undefined}
      style={[
        styles.cover,
        {
          width: size,
          height: size,
          zIndex: target.z,
          padding: frame,
          borderRadius: radius,
          boxShadow: [...shadows[shadow]],
        },
        aStyle,
      ]}
    >
      {source === null ? (
        <VinylCover side={size - frame * 2} radius={inner} />
      ) : failed ? (
        <View style={[styles.missing, { borderRadius: inner }]}>
          <Ionicons name="musical-notes" size={size * 0.2} color={colors.textTertiary} />
        </View>
      ) : (
        <Image
          source={typeof source === 'number' ? source : { uri: source }}
          style={[styles.image, { borderRadius: inner }]}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={180}
          onError={() => setFailed(true)}
        />
      )}
    </Animated.View>
  );
}

const VINYL = require('../../../assets/images/riff-vinyl.png');
// The record inside the 1254 × 1254 PNG: diameter ≈ 0.851 of the image, centre
// offset (−5.5, +11.5) px. Used to centre the disc itself and size it.
const VINYL_DISC = 0.851;
const VINYL_DX = -5.5 / 1254;
const VINYL_DY = 11.5 / 1254;
/** Disc diameter as a fraction of the cover image area (breathing room). */
const VINYL_FILL = 0.84;

/**
 * Pre-start cover: the supplied Riff vinyl PNG, unaltered, centred over a
 * brand-purple gradient. Fills the same image area as an album cover.
 */
function VinylCover({ side, radius }: { side: number; radius: number }) {
  const img = (side * VINYL_FILL) / VINYL_DISC;
  return (
    <View
      style={[styles.vinyl, { borderRadius: radius }]}
      accessible
      accessibilityLabel="Riff. No songs yet."
    >
      <LinearGradient
        colors={['#9F75F8', colors.accent, '#5B21B6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Image
        source={VINYL}
        style={{
          position: 'absolute',
          width: img,
          height: img,
          left: (side - img) / 2 - VINYL_DX * img,
          top: (side - img) / 2 - VINYL_DY * img,
        }}
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  vinyl: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.accent,
  },
  cover: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#FFFFFF',
  },
  image: {
    flex: 1,
  },
  missing: {
    flex: 1,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
