import React, { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, Image as SvgImage } from 'react-native-svg';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { motion } from '../../theme/motion';
import { shadows } from '../../theme/shadows';

export interface PortraitMember {
  id: string;
  /** Profile photo URL or local asset; missing → neutral fallback. */
  photo?: string | number | null;
}

export interface MemberPortraitsProps {
  members: readonly PortraitMember[];
  /** Box width (the folder composition width). */
  width: number;
  /** Box height. */
  height: number;
  /** Distance from the box top to the card's top (same as the album cover). */
  top: number;
  /** The folder's album cover size — the shared card is exactly this size. */
  baseSize: number;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Tune here.
export const PORTRAIT = {
  aspect: 1.32, // oval height ÷ width
  max: 6,
  // Fraction of the card's inner (white-inset) area the arrangement may use.
  fill: 0.9,
  gap: 0.045, // × inner size, between ovals
  singleHeight: 0.86, // 1 member: oval height × inner size
  pairWidth: 0.42, // 2 members: oval width × inner size
  pairSpacing: 0.94, // 2 members: centre distance × oval width (slight overlap)
  pairRotation: 10, // degrees, outward
  outline: '#D4D4D8',
  outlineWidth: 1.5,
} as const;

// Same proportions as the single album cover card in LayeredArtwork.
const CARD_RADIUS_RATIO = 0.07;
const CARD_INSET_RATIO = 0.065;

interface Oval {
  cx: number; // centre within the inner area
  cy: number;
  w: number;
  h: number;
  rot: number;
}

/** Row structure: 1–3 → one row; 4 → 2+2; 5 → 3+2; 6+ → 3+3. */
function rowsFor(n: number): number[] {
  if (n <= 3) return [n];
  if (n === 4) return [2, 2];
  return [3, n - 3];
}

/** Ovals laid out inside a square inner area of side `A`. */
function layoutOvals(n: number, A: number): Oval[] {
  const c = A / 2;
  if (n === 1) {
    const h = A * PORTRAIT.singleHeight;
    return [{ cx: c, cy: c, w: h / PORTRAIT.aspect, h, rot: 0 }];
  }
  if (n === 2) {
    const w = A * PORTRAIT.pairWidth;
    const d = w * PORTRAIT.pairSpacing;
    const h = w * PORTRAIT.aspect;
    return [
      { cx: c - d / 2, cy: c, w, h, rot: -PORTRAIT.pairRotation },
      { cx: c + d / 2, cy: c, w, h, rot: PORTRAIT.pairRotation },
    ];
  }
  const rows = rowsFor(n);
  const cols = Math.max(...rows);
  const gap = A * PORTRAIT.gap;
  const usable = A * PORTRAIT.fill;
  // Largest oval width that fits both across and down.
  const byWidth = (usable - gap * (cols - 1)) / cols;
  const byHeight = (usable - gap * (rows.length - 1)) / rows.length / PORTRAIT.aspect;
  const w = Math.min(byWidth, byHeight);
  const h = w * PORTRAIT.aspect;
  const blockH = rows.length * h + (rows.length - 1) * gap;
  const top = (A - blockH) / 2;
  const ovals: Oval[] = [];
  rows.forEach((count, r) => {
    const rowW = count * w + (count - 1) * gap;
    const left = (A - rowW) / 2;
    for (let i = 0; i < count; i++) {
      ovals.push({ cx: left + i * (w + gap) + w / 2, cy: top + r * (h + gap) + h / 2, w, h, rot: 0 });
    }
  });
  return ovals;
}

/**
 * Pre-start folder artwork: a custom Riff "album cover" — identical in size,
 * position, white frame, corner radii and shadow to a single album cover —
 * with a brand-purple interior holding up to six tall oval member portraits
 * (thin light-grey outlines). Because the
 * card occupies the single-cover slot, the hand-off to album artwork happens
 * in place. The overflow count lives in the folder's avatar stack, not here.
 */
export default function MemberPortraits({
  members,
  width: W,
  height: H,
  top,
  baseSize: C,
  animated = true,
  style,
}: MemberPortraitsProps) {
  const shown = members.slice(0, PORTRAIT.max);
  const n = shown.length;
  if (n === 0) return null;

  const inset = Math.max(4, Math.round(C * CARD_INSET_RATIO));
  const radius = Math.max(8, Math.round(C * CARD_RADIUS_RATIO));
  const A = C - inset * 2;
  // Same inner corner radius as the album cover images (LayeredArtwork).
  const innerRadius = Math.max(2, Math.round(radius * 0.35));
  const ovals = layoutOvals(n, A);

  return (
    <Animated.View
      entering={animated ? FadeIn.duration(motion.duration.base) : undefined}
      exiting={animated ? FadeOut.duration(motion.duration.base) : undefined}
      style={[{ width: W, height: H }, style]}
      pointerEvents="none"
    >
      <View
        style={[
          styles.card,
          {
            left: (W - C) / 2,
            top,
            width: C,
            height: C,
            borderRadius: radius,
            padding: inset,
            boxShadow: [...shadows.artwork],
          },
        ]}
        accessible
        accessibilityLabel={`${members.length} ${members.length === 1 ? 'member' : 'members'}`}
      >
        {/* Riff-purple "cover" inside the white frame: a custom album cover
            made of the league's members. */}
        <View style={[styles.cover, { width: A, height: A, borderRadius: innerRadius }]}>
          {shown.map((m, i) => (
            <OvalPortrait key={m.id} photo={m.photo} oval={ovals[i]} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

function OvalPortrait({ photo, oval }: { photo?: string | number | null; oval: Oval }) {
  const clipId = `portrait${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { w, h } = oval;
  const sw = PORTRAIT.outlineWidth;
  const rx = w / 2 - sw / 2;
  const ry = h / 2 - sw / 2;
  const hasPhoto = photo != null && photo !== '';
  return (
    <View
      style={[
        styles.oval,
        {
          left: oval.cx - w / 2,
          top: oval.cy - h / 2,
          width: w,
          height: h,
          transform: [{ rotate: `${oval.rot}deg` }],
        },
      ]}
    >
      <Svg width={w} height={h}>
        <Defs>
          <ClipPath id={clipId}>
            <Ellipse cx={w / 2} cy={h / 2} rx={rx} ry={ry} />
          </ClipPath>
        </Defs>
        {hasPhoto ? (
          <SvgImage
            href={typeof photo === 'number' ? photo : { uri: photo as string }}
            width={w}
            height={h}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        ) : (
          <Ellipse cx={w / 2} cy={h / 2} rx={rx} ry={ry} fill={colors.surface3} />
        )}
        <Ellipse cx={w / 2} cy={h / 2} rx={rx} ry={ry} fill="none" stroke={PORTRAIT.outline} strokeWidth={sw} />
      </Svg>
      {!hasPhoto && (
        <View style={styles.fallbackIcon} pointerEvents="none">
          <Ionicons name="person" size={Math.round(w * 0.42)} color={colors.textTertiary} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
  cover: {
    backgroundColor: colors.accent,
    overflow: 'hidden',
  },
  oval: {
    position: 'absolute',
  },
  fallbackIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
