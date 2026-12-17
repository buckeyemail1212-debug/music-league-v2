import React, { useCallback } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '../../theme/motion';
import { haptic, type HapticKind } from '../../utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Scale while pressed. Default motion.pressScale.default (0.96). */
  scaleTo?: number;
  /** Haptic fired on a completed press. Off by default. */
  haptic?: HapticKind | false;
}

/**
 * Pressable that shrinks slightly on touch and springs back on release.
 * With Reduce Motion on, it dims briefly instead of scaling.
 * Haptics fire on press (not press-in), so a touch that turns into a
 * scroll never buzzes.
 */
export default function PressableScale({
  style,
  children,
  scaleTo = motion.pressScale.default,
  haptic: hapticKind = false,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.value * 0.25 }
      : { transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }] },
  );

  const handlePressIn = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = reduceMotion
        ? withTiming(1, { duration: motion.duration.fast })
        : withSpring(1, motion.spring.press);
      onPressIn?.(e);
    },
    [onPressIn, pressed, reduceMotion],
  );

  const handlePressOut = useCallback(
    (e: GestureResponderEvent) => {
      pressed.value = reduceMotion
        ? withTiming(0, { duration: motion.duration.base })
        : withSpring(0, motion.spring.release);
      onPressOut?.(e);
    },
    [onPressOut, pressed, reduceMotion],
  );

  const handlePress = useCallback(
    (e: GestureResponderEvent) => {
      if (hapticKind) haptic(hapticKind);
      onPress?.(e);
    },
    [hapticKind, onPress],
  );

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress || hapticKind ? handlePress : undefined}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
