import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, layout } from '@/theme';

type Props = {
  icon: ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
  variant?: 'plain' | 'outline' | 'accent';
  showDot?: boolean;
};

// Round icon-only button. "label" is read out by screen readers.
export function IconButton({ icon, label, onPress, variant = 'plain', showDot = false }: Props) {
  const color = variant === 'accent' ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed]}
    >
      <Feather name={icon} size={20} color={color} />
      {showDot ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: layout.minTouch,
    height: layout.minTouch,
    borderRadius: layout.minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain: {},
  outline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  accent: { backgroundColor: colors.accent },
  pressed: { opacity: 0.7 },
  dot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
});
