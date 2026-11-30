import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { statusLabel, stepOf, STEPS } from '@/lib/ticket-status';
import { colors, fonts, spacing, statusColors } from '@/theme';
import type { TicketStatus } from '@/types/database';

// Five-part bar: Pending, Approved, Ongoing, Fixed, Complete.
export function ProgressSteps({ status }: { status: TicketStatus }) {
  const current = STEPS.indexOf(stepOf(status));

  return (
    <View style={styles.row} accessible accessibilityLabel={`Progress: ${statusLabel[STEPS[current]]}`}>
      {STEPS.map((step, index) => {
        const isCurrent = index === current;
        return (
          <View key={step} style={styles.step}>
            <View style={[styles.bar, index <= current && styles.barReached]} />
            <AppText
              variant="caption"
              color={isCurrent ? statusColors.blue.text : colors.textSecondary}
              style={[styles.label, isCurrent && styles.current]}
              numberOfLines={1}
            >
              {statusLabel[step]}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  step: { flex: 1, gap: spacing.xs + 2 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  barReached: { backgroundColor: statusColors.blue.text },
  label: { fontSize: 11 },
  current: { fontFamily: fonts.semibold },
});
