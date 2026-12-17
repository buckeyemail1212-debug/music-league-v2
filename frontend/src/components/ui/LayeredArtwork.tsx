import React, { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { radius as radii } from '../../theme/radius';
import { shadows, type ShadowLevel } from '../../theme/shadows';
import { borderWidth as borderWidths } from '../../theme/glass';

export interface LayeredArtworkProps {
  /** Artwork URLs. Up to 3 are shown; null/empty entries are skipped. */
  uris: readonly (string | null | undefined)[];
  /** Side length of each (square) artwork tile, in points. */
  size: number;
  /** Rotation of the outer tiles, in degrees. Default 8. */
  rotation?: number;
  /** Horizontal offset between tiles as a fraction of size. Default 0.42. */
  spread?: number;
  /** White frame width. Default 3. */
  borderWidth?: number;
  /** Frame color. Default white. */
  borderColor?: string;
  /** Corner radius of each tile. Default radius.artwork. */
  radius?: number;
  /** Shadow under each tile. Default 'artwork'. */
  shadow?: ShadowLevel;
  /** With no usable artwork: show one placeholder tile (default) or nothing. */
  emptyBehavior?: 'placeholder' | 'hidden';
  style?: StyleProp<ViewStyle>;
}

const MAX = 3;

/**
 * Dimensional album-art composition.
 *  1 image  → centered, upright.
 *  2 images → fanned left/right, rotated in opposite directions.
 *  3 images → two fanned behind, the first image upright in front.
 * Images load through expo-image with memory+disk caching; a failed image
 * falls back to a neutral music-note tile.
 */
export default function LayeredArtwork({
  uris,
  size,
  rotation = 8,
  spread = 0.42,
  borderWidth = borderWidths.artwork,
  borderColor = colors.bg,
  radius = radii.artwork,
  shadow = 'artwork',
  emptyBehavior = 'placeholder',
  style,
}: LayeredArtworkProps) {
  const items = uris.filter((u): u is string => !!u && u.trim().length > 0).slice(0, MAX);

  if (items.length === 0 && emptyBehavior === 'hidden') return null;
  const tiles: (string | null)[] = items.length ? items : [null];
  const n = tiles.length;

  const offset = size * spread;
  // Bounding-box growth of a square rotated by `rotation` degrees.
  const rad = (Math.abs(rotation) * Math.PI) / 180;
  const bleed = n > 1 ? size * (Math.sin(rad) + Math.cos(rad) - 1) : 0;
  const width = size + offset * (n - 1) + bleed;
  const height = size + bleed;

  // Positions (x offset from center, rotation, z-order) for each layout.
  // The first URI is always the "hero" and sits on top.
  const layout: { dx: number; rot: number; z: number }[] =
    n === 1
      ? [{ dx: 0, rot: 0, z: 1 }]
      : n === 2
        ? [
            { dx: offset / 2, rot: rotation, z: 2 },
            { dx: -offset / 2, rot: -rotation, z: 1 },
          ]
        : [
            { dx: 0, rot: 0, z: 3 },
            { dx: -offset, rot: -rotation, z: 1 },
            { dx: offset, rot: rotation, z: 2 },
          ];

  return (
    <View style={[{ width, height }, style]} pointerEvents="none">
      {tiles.map((uri, i) => {
        const { dx, rot, z } = layout[i];
        return (
          <View
            key={`${i}-${uri ?? 'empty'}`}
            style={[
              styles.tile,
              {
                width: size,
                height: size,
                left: (width - size) / 2 + dx,
                top: (height - size) / 2,
                zIndex: z,
                borderRadius: radius,
                padding: borderWidth,
                backgroundColor: borderColor,
                boxShadow: [...shadows[shadow]],
                transform: [{ rotate: `${rot}deg` }],
              },
            ]}
          >
            <ArtTile uri={uri} radius={Math.max(0, radius - borderWidth)} />
          </View>
        );
      })}
    </View>
  );
}

function ArtTile({ uri, radius }: { uri: string | null; radius: number }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={[styles.placeholder, { borderRadius: radius }]}>
        <Ionicons name="musical-notes" size={22} color={colors.textTertiary} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.image, { borderRadius: radius }]}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={180}
      recyclingKey={uri}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  tile: {
    position: 'absolute',
  },
  image: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
