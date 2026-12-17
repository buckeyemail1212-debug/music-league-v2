import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Thin wrapper over expo-haptics so the app uses a small, consistent
// vocabulary of feedback. Every call is fire-and-forget: failures (simulator,
// unsupported device, web) are swallowed so haptics can never break a flow.

export type HapticKind =
  | 'tap'        // light impact: ordinary buttons, cards
  | 'press'      // medium impact: primary actions
  | 'heavy'      // heavy impact: rare, emphatic moments
  | 'selection'  // selection tick: pickers, segmented controls, carousels
  | 'success'
  | 'warning'
  | 'error';

let enabled = true;

/** Globally enable/disable haptics (e.g. for a future user setting). */
export function setHapticsEnabled(value: boolean) {
  enabled = value;
}

export function haptic(kind: HapticKind = 'tap'): void {
  if (!enabled || Platform.OS === 'web') return;
  let p: Promise<void>;
  switch (kind) {
    case 'tap':
      p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      break;
    case 'press':
      p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      break;
    case 'heavy':
      p = Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      break;
    case 'selection':
      p = Haptics.selectionAsync();
      break;
    case 'success':
      p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      break;
    case 'warning':
      p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      break;
    case 'error':
      p = Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      break;
  }
  p.catch(() => {});
}
