import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { StatusChip } from '@/components/StatusChip';
import { dueText, shortUnit } from '@/components/TicketCard';
import { ProgressSteps } from '@/components/ticket/ProgressSteps';
import { TicketPhoto } from '@/components/ticket/TicketPhoto';
import { TicketTimeline } from '@/components/ticket/TicketTimeline';
import { formatDateTime } from '@/lib/format';
import { isOpen, isOverdue } from '@/lib/ticket-status';
import type { TicketHistoryItem, TicketWithPeople } from '@/lib/tickets';
import { colors, spacing } from '@/theme';
import type { Role } from '@/types/database';

type Props = {
  ticket: TicketWithPeople;
  history: TicketHistoryItem[];
  viewerRole: Role;
};

// Everything about one ticket. Each role adds its own action buttons around it.
export function TicketSummary({ ticket, viewerRole }: Omit<Props, 'history'>) {
  return (
    <Card>
      {viewerRole !== 'tenant' ? (
        <AppText variant="label" color={colors.textSecondary}>
          {ticket.store?.store_name} · {shortUnit(ticket.store?.unit_location)}
        </AppText>
      ) : null}
      <View style={styles.titleRow}>
        <AppText variant="heading" style={styles.flex}>
          {ticket.title}
        </AppText>
        <StatusChip status={ticket.status} />
      </View>
      {ticket.status !== 'cancelled' ? <ProgressSteps status={ticket.status} /> : <AppText variant="caption">Cancelled. See updates for the reason.</AppText>}
    </Card>
  );
}

export function TicketInfo({ ticket, viewerRole }: Omit<Props, 'history'>) {
  const overdue = isOverdue(ticket);
  return (
    <Card>
      <View style={styles.grid}>
        <Field label="Category" value={ticket.issue_category} />
        <Field
          label="Priority"
          value={ticket.priority}
          color={ticket.priority === 'High' ? colors.danger : undefined}
        />
        <Field label="Location" value={ticket.location} />
        <Field label="Submitted" value={formatDateTime(ticket.created_at)} />
        <Field
          label="Handled by"
          value={
            ticket.handler
              ? `${ticket.handler.full_name} (${ticket.handler.department ?? 'Staff'})`
              : 'Not assigned yet'
          }
        />
        <Field
          label={ticket.status === 'cancelled' ? 'Cancelled' : isOpen(ticket) ? 'Target time' : 'Finished'}
          value={
            isOpen(ticket)
              ? `${formatDateTime(ticket.sla_due_at)} (${dueText(ticket.sla_due_at)})`
              : formatDateTime(ticket.status === 'cancelled' ? ticket.updated_at : ticket.completed_at ?? ticket.updated_at)
          }
          color={overdue ? colors.danger : undefined}
        />
        {viewerRole !== 'tenant' && ticket.reporter ? (
          <Field label="Reported by" value={ticket.reporter.full_name} />
        ) : null}
      </View>

      <View style={styles.block}>
        <AppText variant="caption">Description</AppText>
        <AppText variant="body">{ticket.description}</AppText>
      </View>

      {ticket.photo_url ? <><AppText variant="label">Reported problem</AppText><TicketPhoto key={ticket.photo_url} path={ticket.photo_url} /></> : null}
      {ticket.repair_photo_url ? <><AppText variant="label">Repair evidence</AppText><TicketPhoto key={ticket.repair_photo_url} path={ticket.repair_photo_url} label="Repair evidence" /></> : null}
    </Card>
  );
}

export function TicketUpdates({ history, viewerRole }: Pick<Props, 'history' | 'viewerRole'>) {
  return (
    <Card>
      <AppText variant="bodyStrong" accessibilityRole="header">
        Updates
      </AppText>
      <TicketTimeline history={history} viewerRole={viewerRole} />
    </Card>
  );
}

function Field({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.field}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="label" color={color}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  field: { width: '50%', paddingRight: spacing.sm, gap: 2 },
  block: { gap: spacing.xs },
});
