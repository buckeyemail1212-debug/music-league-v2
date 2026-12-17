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
  // Oval outline (original approved treatment).
  outline: '#D4D4D8',
  outlineWidth: 1.5,
} as const;

// White card matching the album artwork cards (LayeredArtwork): same corner
// radius (0.07 × cover size, min 8), same white inset as the cover frame
// (0.065 × cover size, min 4) and the same shadow token.
const CARD_RADIUS_RATIO = 0.07;
const CARD_INSET_RATIO = 0.065;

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
 * Pre-start folder artwork: each member's tall oval profile picture (thin
 * light-grey outline) centred in a white rounded card styled like the album
 * artwork cards, placed behind the frosted front panel. Only the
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
        <Portrait
          key={m.id}
          photo={m.photo}
          w={pw}
          h={ph}
          slot={slots[i]}
          radius={Math.max(8, Math.round(baseSize * CARD_RADIUS_RATIO))}
          inset={Math.max(4, Math.round(baseSize * CARD_INSET_RATIO))}
        />
      ))}
    </Animated.View>
  );
}

/**
 * One member card: a white rounded rectangle (the album-card treatment) with
 * the tall oval portrait centred inside it. Rotation applies to the whole
 * card, portrait included.
 */
function Portrait({
  photo,
  w,
  h,
  slot,
  radius,
  inset,
}: {
  photo?: string | number | null;
  w: number;
  h: number;
  slot: Slot;
  radius: number;
  inset: number;
}) {
  const clipId = `portrait${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  // Oval area inside the card's white inset.
  const ow = w - inset * 2;
  const oh = h - inset * 2;
  const sw = PORTRAIT.outlineWidth;
  const rx = ow / 2 - sw / 2;
  const ry = oh / 2 - sw / 2;
  const hasPhoto = photo != null && photo !== '';
  return (
    <View
      style={[
        styles.card,
        {
          left: slot.x,
          top: slot.y,
          width: w,
          height: h,
          zIndex: slot.z,
          borderRadius: radius,
          padding: inset,
          boxShadow: [...shadows.artwork],
          transform: [{ rotate: `${slot.rot}deg` }],
        },
      ]}
    >
      <View style={{ width: ow, height: oh }}>
        <Svg width={ow} height={oh}>
          <Defs>
            <ClipPath id={clipId}>
              <Ellipse cx={ow / 2} cy={oh / 2} rx={rx} ry={ry} />
            </ClipPath>
          </Defs>
          {hasPhoto ? (
            <SvgImage
              href={typeof photo === 'number' ? photo : { uri: photo as string }}
              width={ow}
              height={oh}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${clipId})`}
            />
          ) : (
            <Ellipse cx={ow / 2} cy={oh / 2} rx={rx} ry={ry} fill={colors.surface3} />
          )}
          <Ellipse cx={ow / 2} cy={oh / 2} rx={rx} ry={ry} fill="none" stroke={PORTRAIT.outline} strokeWidth={sw} />
        </Svg>
        {!hasPhoto && (
          <View style={styles.fallbackIcon} pointerEvents="none">
            <Ionicons name="person" size={Math.round(ow * 0.42)} color={colors.textTertiary} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
