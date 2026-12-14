import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatDateTime } from '@/lib/format';
import { statusLabel } from '@/lib/ticket-status';
import type { TicketHistoryItem } from '@/lib/tickets';
import { colors, spacing, statusColors } from '@/theme';
import type { Role, TicketStatus } from '@/types/database';

const defaultTitle: Record<TicketStatus, string> = {
  pending: 'Report received',
  assigned: 'Technician assigned',
  in_progress: 'Work started',
  completed: 'Marked as fixed',
  closed: 'Fix confirmed by the store',
  reopened: 'Reopened by the store',
  on_hold: 'Repair put on hold',
  cancelled: 'Report cancelled',
};

// Newest update first. The note written by staff is the title when there is one.
export function TicketTimeline({ history, viewerRole }: { history: TicketHistoryItem[]; viewerRole: Role }) {
  return (
    <View style={styles.list}>
      {history.map((item, index) => {
        const statusChanged = item.old_status !== item.new_status && item.new_status;
        const title =
          item.note ??
          (statusChanged && item.new_status ? defaultTitle[item.new_status] : 'Message from mall management');
        const meta = [
          statusChanged && item.note && item.new_status ? statusLabel[item.new_status] : null,
          formatDateTime(item.created_at),
          authorName(item, viewerRole),
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <View key={item.update_id} style={styles.item}>
            <View style={[styles.dot, index === 0 && styles.dotLatest]} />
            <View style={styles.text}>
              <AppText variant="label">{title}</AppText>
              <AppText variant="caption">{meta}</AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function authorName(item: TicketHistoryItem, viewerRole: Role): string {
  if (!item.author) return 'Store staff';
  if (item.author.role === 'tenant') return viewerRole === 'tenant' ? 'Your store' : item.author.full_name;
  // Tenants see the mall as one team; staff see who did what.
  if (viewerRole === 'tenant') return 'Mall management';
  return item.author.department ? `${item.author.full_name} (${item.author.department})` : item.author.full_name;
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 5, backgroundColor: colors.borderStrong },
  dotLatest: { backgroundColor: statusColors.blue.text },
  text: { flex: 1, gap: 1 },
});
