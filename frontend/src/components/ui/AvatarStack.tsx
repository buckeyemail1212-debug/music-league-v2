import React, { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';

export interface AvatarStackUser {
  id: string;
  /** Profile photo URL (the API's `profile_photo`), or a local asset. */
  photo?: string | number | null;
}

export interface AvatarStackProps {
  users: readonly AvatarStackUser[];
  /** Avatar diameter. Default 28. */
  size?: number;
  /** Overlap between avatars as a fraction of size. Default 0.32. */
  overlap?: number;
  /** Max avatars before collapsing into a "+N" bubble. Default 4. */
  max?: number;
  /**
   * Total member count, if larger than `users.length` (e.g. only a few
   * members' photos were loaded). Drives the "+N" number.
   */
  total?: number;
  /** Ring width around each avatar. Default 2. */
  borderWidth?: number;
  /** Ring color. Default white. */
  borderColor?: string;
  /** Soft shadow under each avatar. Default false. */
  shadow?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Overlapping circular avatars. Matches the app's existing avatar fallback
 * (surface3 circle with a person glyph, as used on league standings).
 * The first user sits on top.
 */
export default function AvatarStack({
  users,
  size = 28,
  overlap = 0.32,
  max = 4,
  total,
  borderWidth = 2,
  borderColor = colors.bg,
  shadow = false,
  style,
}: AvatarStackProps) {
  const ringShadow = shadow ? { boxShadow: [...shadows.xs] } : null;
  const count = Math.max(total ?? 0, users.length);
  const shown = users.slice(0, Math.max(0, max));
  const extra = count - shown.length;
  const step = -Math.round(size * overlap);
  const outer = size + borderWidth * 2;
  const layers = shown.length + (extra > 0 ? 1 : 0);

  return (
    <View style={[styles.row, style]}>
      {shown.map((u, i) => (
        <View
          key={u.id}
          style={[
            styles.ring,
            {
              width: outer,
              height: outer,
              borderRadius: outer / 2,
              padding: borderWidth,
              backgroundColor: borderColor,
              marginLeft: i === 0 ? 0 : step,
              zIndex: layers - i,
            },
            ringShadow,
          ]}
        >
          <Avatar key={String(u.photo ?? 'none')} photo={u.photo} size={size} />
        </View>
      ))}
      {extra > 0 && (
        <View
          style={[
            styles.ring,
            {
              width: outer,
              height: outer,
              borderRadius: outer / 2,
              padding: borderWidth,
              backgroundColor: borderColor,
              marginLeft: shown.length === 0 ? 0 : step,
              zIndex: 0,
            },
            ringShadow,
          ]}
        >
          <View style={[styles.more, { width: size, height: size, borderRadius: size / 2 }]}>
            <Text style={[styles.moreText, { fontSize: Math.max(10, Math.round(size * 0.38)) }]} numberOfLines={1}>
              +{extra > 99 ? '99' : extra}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

function Avatar({ photo, size }: { photo?: string | number | null; size: number }) {
  const [failed, setFailed] = useState(false);
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (photo && !failed) {
    return (
      <Image
        source={typeof photo === 'number' ? photo : { uri: photo }}
        style={circle}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        recyclingKey={typeof photo === 'string' ? photo : undefined}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <View style={[styles.fallback, circle]}>
      <Ionicons name="person" size={Math.round(size * 0.55)} color={colors.textTertiary} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    backgroundColor: colors.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: {
    backgroundColor: colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: {
    color: colors.textSecondary,
    fontWeight: '700',
  },
});
