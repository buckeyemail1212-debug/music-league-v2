// TEMPORARY, DEVELOPMENT-ONLY entry point to the Riff Design Lab.
// Loaded by the Home screen only when __DEV__; production bundles never
// include this module. Floats above the content, so Home's layout is
// unaffected. Remove once the visual modernization is complete.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

export default function DevLabButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/design-lab')}
      style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel="Open Design Lab (development only)"
      hitSlop={8}
    >
      <Ionicons name="flask-outline" size={14} color={colors.onAccent} />
      <Text style={styles.text}>Design Lab</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    position: 'absolute',
    left: 16,
    bottom: 128,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.accent,
    boxShadow: '0 4px 12px rgba(124,58,237,0.35)',
    zIndex: 50,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.onAccent,
  },
});
