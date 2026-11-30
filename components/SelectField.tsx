import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, layout, radius, spacing } from '@/theme';

type Option = { value: string; label: string };

type Props = {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | null;
  disabled?: boolean;
};

// A dropdown that works the same on web and phones: tap to open a list in a sheet.
export function SelectField({
  label,
  options,
  value,
  onChange,
  placeholder = 'Choose…',
  error,
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.field, !!error && styles.invalid, disabled && styles.disabled]}
      >
        <AppText variant="body" color={selected ? colors.text : colors.textSecondary} style={styles.flex}>
          {selected?.label ?? placeholder}
        </AppText>
        {disabled ? null : <Feather name="chevron-down" size={18} color={colors.textSecondary} />}
      </Pressable>
      {error ? (
        <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close list">
          <Pressable style={styles.sheet} accessibilityViewIsModal>
            <AppText variant="heading" style={styles.sheetTitle}>
              {label}
            </AppText>
            <ScrollView>
              {options.map((option) => {
                const isSelected = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                  >
                    <AppText variant={isSelected ? 'bodyStrong' : 'body'} style={styles.flex}>
                      {option.label}
                    </AppText>
                    {isSelected ? <Feather name="check" size={18} color={colors.accent} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.minTouch,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  disabled: { backgroundColor: colors.background },
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(26,26,26,0.35)', justifyContent: 'center', padding: spacing.lg },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '70%',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
  },
  sheetTitle: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.minTouch + 4,
    paddingHorizontal: spacing.lg,
  },
  optionPressed: { backgroundColor: colors.background },
});
