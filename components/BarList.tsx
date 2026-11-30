import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, spacing } from '@/theme';

type Row = { label: string; value: number };

// Plain horizontal bar chart for one series. Every bar has its label and number,
// so the numbers can be read without relying on bar length or colour.
export function BarList({ rows, unit }: { rows: Row[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row} accessible accessibilityLabel={`${row.label}: ${row.value} ${unit}`}>
          <AppText variant="label" style={styles.label} numberOfLines={1}>
            {row.label}
          </AppText>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${(row.value / max) * 100}%` }]} />
          </View>
          <AppText variant="label" style={styles.value}>
            {row.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { width: 120 },
  track: { flex: 1, height: 14, justifyContent: 'center' },
  bar: {
    height: 14,
    minWidth: 2,
    backgroundColor: colors.accent,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  value: { width: 28, textAlign: 'right' },
});
