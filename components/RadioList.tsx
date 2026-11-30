import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, layout, radius, spacing, statusColors } from '@/theme';

type Option<T extends string> = { value: T; label: string; tone: keyof typeof statusColors };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

// "Change status" list from the update screen design.
export function RadioList<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={[styles.option, selected && styles.selected]}
            >
              <View style={[styles.dot, { backgroundColor: statusColors[option.tone].text }]} />
              <AppText variant="body" style={styles.flex}>
                {option.label}
              </AppText>
              {selected ? <Feather name="check" size={18} color={colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  list: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouch + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.accent, borderWidth: 1.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  flex: { flex: 1 },
});
