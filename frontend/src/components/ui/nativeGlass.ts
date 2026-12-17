import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import type { GlassViewProps } from 'expo-glass-effect';

// Capability detection for native iOS Liquid Glass (expo-glass-effect).
//
// expo-glass-effect resolves its native view as soon as it is imported, which
// throws on a binary built without the module (e.g. an older dev client or
// store build). So we first ask for the native module *optionally* and only
// then require the JS package. Result is computed once and cached.

type NativeGlass = { GlassView: ComponentType<GlassViewProps> } | null;

let cached: NativeGlass | undefined;

function load(): NativeGlass {
  if (Platform.OS !== 'ios') return null;
  try {
    if (!requireOptionalNativeModule('ExpoGlassEffect')) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-glass-effect') as typeof import('expo-glass-effect');
    // isLiquidGlassAvailable: built with the iOS 26 SDK and running on iOS 26+.
    // isGlassEffectAPIAvailable: guards early iOS 26 betas that lack the API.
    if (!mod.isLiquidGlassAvailable() || !mod.isGlassEffectAPIAvailable()) return null;
    return { GlassView: mod.GlassView };
  } catch {
    return null;
  }
}

/** Returns the native GlassView when Liquid Glass is supported, else null. */
export function getNativeGlass(): NativeGlass {
  if (cached === undefined) cached = load();
  return cached;
}

export function isNativeGlassSupported(): boolean {
  return getNativeGlass() !== null;
}

/** Raw capability flags, for the Design Lab's diagnostics panel. */
export function getGlassDiagnostics(): {
  moduleLinked: boolean;
  liquidGlassAvailable: boolean | null;
  glassApiAvailable: boolean | null;
} {
  if (Platform.OS !== 'ios') return { moduleLinked: false, liquidGlassAvailable: null, glassApiAvailable: null };
  try {
    if (!requireOptionalNativeModule('ExpoGlassEffect')) {
      return { moduleLinked: false, liquidGlassAvailable: null, glassApiAvailable: null };
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-glass-effect') as typeof import('expo-glass-effect');
    return {
      moduleLinked: true,
      liquidGlassAvailable: mod.isLiquidGlassAvailable(),
      glassApiAvailable: mod.isGlassEffectAPIAvailable(),
    };
  } catch {
    return { moduleLinked: false, liquidGlassAvailable: null, glassApiAvailable: null };
  }
}
