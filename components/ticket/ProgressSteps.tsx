import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { statusGroup, type StatusGroup } from '@/lib/ticket-status';
import { colors, fonts, spacing, statusColors } from '@/theme';
import type { TicketStatus } from '@/types/database';

const steps: { group: StatusGroup; label: string }[] = [
  { group: 'pending', label: 'Pending' },
  { group: 'in_progress', label: 'In progress' },
  { group: 'completed', label: 'Completed' },
];

// Three-part bar from the design: Pending, In progress, Completed.
export function ProgressSteps({ status }: { status: TicketStatus }) {
  const current = steps.findIndex((s) => s.group === statusGroup(status));

  return (
    <View style={styles.row} accessible accessibilityLabel={`Progress: ${steps[current].label}`}>
      {steps.map((step, index) => {
        const reached = index <= current;
        const isCurrent = index === current;
        return (
          <View key={step.group} style={styles.step}>
            <View style={[styles.bar, reached && styles.barReached]} />
            <AppText
              variant="caption"
              color={isCurrent ? statusColors.blue.text : colors.textSecondary}
              style={isCurrent && styles.current}
            >
              {step.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs + 2 },
  step: { flex: 1, gap: spacing.xs + 2 },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  barReached: { backgroundColor: statusColors.blue.text },
  current: { fontFamily: fonts.semibold },
});
