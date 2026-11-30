import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, radius, spacing, statusColors } from '@/theme';

type Count = { label: string; value: number; tone: keyof typeof statusColors };

// The three numbers at the top of the home and "All reports" screens.
export function CountCards({ counts }: { counts: Count[] }) {
  return (
    <View style={styles.row}>
      {counts.map((count) => (
        <View key={count.label} style={styles.card} accessible accessibilityLabel={`${count.value} ${count.label}`}>
          <AppText variant="title" color={statusColors[count.tone].text}>
            {count.value}
          </AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {count.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
  },
});
