import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Pill, StatusChip } from '@/components/StatusChip';
import { formatDate, formatDateTime, formatDuration } from '@/lib/format';
import { isOpen, isOverdue } from '@/lib/ticket-status';
import type { TicketWithPeople } from '@/lib/tickets';
import { colors, radius, spacing } from '@/theme';

type Props = {
  ticket: TicketWithPeople;
  onPress: () => void;
  // tenant: "#MR-1047 · Lighting" on top, no priority. staff: store and unit on top.
  // technician: due time at the bottom.
  variant?: 'tenant' | 'staff' | 'technician';
};

// "Ground Floor, G-12" -> "G-12"
export const shortUnit = (unit: string | null | undefined) => unit?.split(',').pop()?.trim() ?? '';

export function TicketCard({ ticket, onPress, variant = 'tenant' }: Props) {
  const overdue = isOverdue(ticket);
  const top =
    variant === 'tenant'
      ? `#${ticket.ticket_number} · ${ticket.issue_category}`
      : `${ticket.store?.store_name ?? 'Store'} · ${shortUnit(ticket.store?.unit_location)}`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <AppText variant={variant === 'tenant' ? 'caption' : 'label'} style={styles.flex} numberOfLines={1}>
          {top}
        </AppText>
        <StatusChip status={ticket.status} />
      </View>

      <AppText variant="bodyStrong" numberOfLines={2}>
        {ticket.title}
      </AppText>

      <View style={styles.bottomRow}>
        <AppText variant="caption" color={overdue ? colors.danger : undefined} style={styles.flex}>
          {variant === 'tenant'
            ? tenantLine(ticket)
            : variant === 'staff'
              ? `#${ticket.ticket_number} · ${formatDateTime(ticket.created_at)} · `
              : `#${ticket.ticket_number} · ${ticket.priority ?? 'No priority'} · ${
                  isOpen(ticket)
                    ? dueText(ticket.sla_due_at)
                    : `Fixed ${formatDate(ticket.fixed_at ?? ticket.updated_at)}`
                }`}
          {variant === 'staff' ? <PriorityText priority={ticket.priority} /> : null}
        </AppText>
        {overdue ? <Pill label="Overdue" tone="red" /> : null}
      </View>
    </Pressable>
  );
}

// Stores never see priorities. They see their own wish, or the mall's target once approved.
function tenantLine(ticket: TicketWithPeople): string {
  const sent = `Sent ${formatDate(ticket.created_at)}`;
  if (isOpen(ticket) && ticket.sla_due_at) return `${sent} · Target ${formatDate(ticket.sla_due_at)}`;
  if (isOpen(ticket) && ticket.suggested_deadline)
    return `${sent} · Wanted by ${formatDate(ticket.suggested_deadline)}`;
  if (ticket.status === 'fixed' && ticket.fixed_at) return `${sent} · Fixed ${formatDate(ticket.fixed_at)}`;
  return sent;
}

function PriorityText({ priority }: { priority: TicketWithPeople['priority'] }) {
  if (!priority) return <AppText variant="caption">Needs priority</AppText>;
  return (
    <AppText variant="caption" color={priority === 'High' ? colors.danger : undefined}>
      {priority}
    </AppText>
  );
}

export function dueText(slaDueAt: string | null): string {
  if (!slaDueAt) return 'No target yet';
  const ms = new Date(slaDueAt).getTime() - Date.now();
  return ms < 0 ? `Overdue by ${formatDuration(ms)}` : `Due in ${formatDuration(ms)}`;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs + 2,
  },
  pressed: { backgroundColor: '#FAFAFB' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  flex: { flex: 1 },
});
