import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fontSizes, fonts, layout, radius, spacing } from '@/theme';

type Props = { value: string; onChangeText: (text: string) => void; placeholder: string };

export function SearchField({ value, onChangeText, placeholder }: Props) {
  return (
    <View style={styles.box}>
      <Feather name="search" size={18} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouch,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: layout.minTouch,
    fontFamily: fonts.regular,
    fontSize: fontSizes.md,
    color: colors.text,
    outlineWidth: 0,
  },
});
