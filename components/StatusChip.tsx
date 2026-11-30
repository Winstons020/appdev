import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { statusLabel, statusTone } from '@/lib/ticket-status';
import { radius, spacing, statusColors } from '@/theme';
import type { TicketStatus } from '@/types/database';

export function StatusChip({ status }: { status: TicketStatus }) {
  return <Pill label={statusLabel[status]} tone={statusTone[status]} />;
}

// Small coloured label. Always has words, so colour is never the only signal.
export function Pill({ label, tone }: { label: string; tone: keyof typeof statusColors }) {
  const color = statusColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: color.background }]}>
      <AppText variant="label" color={color.text} style={styles.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 3, alignSelf: 'flex-start' },
  text: { fontSize: 12, lineHeight: 16 },
});
