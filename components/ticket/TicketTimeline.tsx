import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatDateTime } from '@/lib/format';
import { DAYS_FIXED_TO_COMPLETE, statusLabel } from '@/lib/ticket-status';
import type { TicketHistoryItem } from '@/lib/tickets';
import { colors, spacing, statusColors } from '@/theme';
import type { Role, TicketStatus } from '@/types/database';

const defaultTitle: Record<TicketStatus, string> = {
  pending: 'Report received',
  approved: 'Approved by Tenant Relations',
  ongoing: 'Work started',
  fixed: 'Marked as fixed',
  complete: `Complete: no problem for ${DAYS_FIXED_TO_COMPLETE} days`,
  reopened: 'Reopened by the store',
};

// Newest update first. The note written by staff is the title when there is one.
export function TicketTimeline({ history, viewerRole }: { history: TicketHistoryItem[]; viewerRole: Role }) {
  // Stores do not see priority-only changes; priorities are internal to the mall.
  const items = history.filter(
    (item) => viewerRole !== 'tenant' || item.old_status !== item.new_status || item.note || !item.new_priority,
  );

  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const statusChanged = item.old_status !== item.new_status && item.new_status;
        const priorityText =
          item.new_priority && viewerRole !== 'tenant' ? `Priority set to ${item.new_priority}` : null;
        const title =
          item.note ??
          (statusChanged && item.new_status
            ? defaultTitle[item.new_status]
            : (priorityText ?? 'Message from the mall'));
        const meta = [
          statusChanged && item.note && item.new_status ? statusLabel[item.new_status] : null,
          title !== priorityText ? priorityText : null,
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
  if (!item.updated_by) return 'Automatic';
  if (!item.author) return 'Store staff';
  if (item.author.role === 'tenant') return viewerRole === 'tenant' ? 'Your store' : item.author.full_name;
  // Stores see the mall as one team; staff see who did what.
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
