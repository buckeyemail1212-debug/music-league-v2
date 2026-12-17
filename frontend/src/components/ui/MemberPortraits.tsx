import React, { useId } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, Image as SvgImage } from 'react-native-svg';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { motion } from '../../theme/motion';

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
  /** Distance from the box top to the first row's top. */
  top: number;
  /** Reference size (the folder's album cover size); portraits scale from it. */
  baseSize: number;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Tall oval proportions and arrangement — tune here.
export const PORTRAIT = {
  aspect: 1.32, // height ÷ width
  max: 6,
  widthSingle: 0.62, // × baseSize
  widthPair: 0.56,
  widthRow: 0.5,
  pairOverlap: 0.18, // × portrait width
  rowOverlap: 0.06,
  pairRotation: 10, // degrees, outward
  secondRowOffset: 0.56, // × portrait height
  // White frame, same proportion as the album cover frames (LayeredArtwork:
  // 0.065 × cover size), applied to the portrait's width.
  frameRatio: 0.065,
  frameMin: 4,
  frameColor: '#FFFFFF',
} as const;

// The album covers' shadow (theme shadows.artwork: 0 2 6 @10% + 0 10 24 @16%)
// expressed as iOS layer shadows. With a transparent view background, iOS
// derives the shadow from the drawn pixels, so it follows the oval exactly —
// boxShadow can only follow rounded rectangles. Android: no portrait shadow.
const CONTACT_SHADOW = Platform.select<ViewStyle>({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowRadius: 3, shadowOpacity: 0.1 },
  default: {},
});
const AMBIENT_SHADOW = Platform.select<ViewStyle>({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowRadius: 12, shadowOpacity: 0.16 },
  default: {},
});

interface Slot {
  x: number; // left
  y: number; // top
  rot: number;
  z: number;
}

/** Row structure: 1-3 → one row; 4 → 3+1; 5 → 3+2; 6+ → 3+3. */
function rowsFor(n: number): number[] {
  if (n <= 3) return [n];
  return [3, n - 3];
}

function layoutSlots(n: number, W: number, top: number, pw: number, ph: number): Slot[] {
  if (n === 1) return [{ x: (W - pw) / 2, y: top, rot: 0, z: 1 }];
  if (n === 2) {
    const step = pw * (1 - PORTRAIT.pairOverlap);
    const left = W / 2 - (pw + step) / 2;
    return [
      { x: left, y: top, rot: -PORTRAIT.pairRotation, z: 1 },
      { x: left + step, y: top, rot: PORTRAIT.pairRotation, z: 2 },
    ];
  }
  const step = pw * (1 - PORTRAIT.rowOverlap);
  const slots: Slot[] = [];
  rowsFor(n).forEach((count, row) => {
    const rowW = pw + step * (count - 1);
    const left = (W - rowW) / 2;
    const y = top + row * ph * PORTRAIT.secondRowOffset;
    for (let i = 0; i < count; i++) {
      // Centre portrait of a row of three sits on top; the second row sits
      // in front of the first.
      const centreBoost = count === 3 && i === 1 ? 1 : 0;
      slots.push({ x: left + i * step, y, rot: 0, z: row * 10 + 1 + centreBoost });
    }
  });
  return slots;
}

/**
 * Pre-start folder artwork: members' profile pictures as tall ovals in thick
 * white frames with the album covers' soft shadow — oval versions of the
 * album artwork cards — placed behind the frosted front panel. Only the
 * two-member layout is angled; all others are upright. At most six are shown;
 * the overflow count lives in the folder's avatar stack, not here.
 */
export default function MemberPortraits({
  members,
  width: W,
  height: H,
  top,
  baseSize,
  animated = true,
  style,
}: MemberPortraitsProps) {
  const shown = members.slice(0, PORTRAIT.max);
  const n = shown.length;
  if (n === 0) return null;

  const pw = Math.round(baseSize * (n === 1 ? PORTRAIT.widthSingle : n === 2 ? PORTRAIT.widthPair : PORTRAIT.widthRow));
  const ph = Math.round(pw * PORTRAIT.aspect);
  const slots = layoutSlots(n, W, top, pw, ph);

  return (
    <Animated.View
      entering={animated ? FadeIn.duration(motion.duration.base) : undefined}
      exiting={animated ? FadeOut.duration(motion.duration.base) : undefined}
      style={[{ width: W, height: H }, style]}
      pointerEvents="none"
    >
      {shown.map((m, i) => (
        <Portrait key={m.id} photo={m.photo} w={pw} h={ph} slot={slots[i]} />
      ))}
    </Animated.View>
  );
}

function Portrait({ photo, w, h, slot }: { photo?: string | number | null; w: number; h: number; slot: Slot }) {
  const clipId = `portrait${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const frame = Math.max(PORTRAIT.frameMin, Math.round(w * PORTRAIT.frameRatio));
  // Outer oval = white frame (fills the existing portrait bounds); inner oval
  // = photograph, inset by the frame width on every side.
  const cx = w / 2;
  const cy = h / 2;
  const orx = w / 2;
  const ory = h / 2;
  const irx = orx - frame;
  const iry = ory - frame;
  const hasPhoto = photo != null && photo !== '';
  return (
    <View
      style={[
        styles.portrait,
        AMBIENT_SHADOW,
        { left: slot.x, top: slot.y, width: w, height: h, zIndex: slot.z, transform: [{ rotate: `${slot.rot}deg` }] },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, CONTACT_SHADOW]}>
        <Svg width={w} height={h}>
          <Defs>
            <ClipPath id={clipId}>
              <Ellipse cx={cx} cy={cy} rx={irx} ry={iry} />
            </ClipPath>
          </Defs>
          <Ellipse cx={cx} cy={cy} rx={orx} ry={ory} fill={PORTRAIT.frameColor} />
          {hasPhoto ? (
            <SvgImage
              href={typeof photo === 'number' ? photo : { uri: photo as string }}
              x={frame}
              y={frame}
              width={w - frame * 2}
              height={h - frame * 2}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
            />
          ) : (
            <Ellipse cx={cx} cy={cy} rx={irx} ry={iry} fill={colors.surface3} />
          )}
        </Svg>
        {!hasPhoto && (
          <View style={styles.fallbackIcon} pointerEvents="none">
            <Ionicons name="person" size={Math.round(w * 0.4)} color={colors.textTertiary} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  portrait: {
    position: 'absolute',
  },
  fallbackIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
