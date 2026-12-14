import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { CountCards } from '@/components/CountCards';
import { EmptyState } from '@/components/EmptyState';
import { FilterTabs } from '@/components/FilterTabs';
import { LoadState } from '@/components/LoadState';
import { NotificationBell } from '@/components/NotificationBell';
import { Screen } from '@/components/Screen';
import { SearchField } from '@/components/SearchField';
import { TicketCard } from '@/components/TicketCard';
import { useRealtime } from '@/lib/realtime';
import { compareByUrgency, groupLabel, isOverdue, statusGroup, type StatusGroup } from '@/lib/ticket-status';
import { listTickets, type TicketWithPeople } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { layout, spacing } from '@/theme';

const filters: { value: StatusGroup | 'all' | 'overdue' | 'review'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'review', label: 'Awaiting confirmation' },
  { value: 'pending', label: groupLabel.pending },
  { value: 'in_progress', label: groupLabel.in_progress },
  { value: 'completed', label: groupLabel.completed },
];

type Props = {
  // Where a ticket opens, for example "/admin/tickets".
  basePath: '/admin/tickets' | '/management/tickets';
  notificationsHref?: Href;
};

// "All reports" list for the helpdesk (admin) and, read-only, for management.
export function AllTicketsScreen({ basePath, notificationsHref }: Props) {
  const [filter, setFilter] = useState<StatusGroup | 'all' | 'overdue' | 'review'>('all');
  const [search, setSearch] = useState('');
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useLoader(listTickets, []);
  useRealtime(['maintenance_reports'], reload);

  const tickets = useMemo(() => data ?? [], [data]);
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/^#/, '');
    return tickets
      .filter((t) => filter === 'all' || (filter === 'overdue' ? isOverdue(t) : filter === 'review' ? t.status === 'completed' : statusGroup(t.status) === filter))
      .filter((t) => !query || matches(t, query))
      .sort(filter === 'completed' ? byFinishedNewest : compareByUrgency);
  }, [tickets, filter, search]);

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const doneThisMonth = tickets.filter(
    (t) => t.completed_at && new Date(t.completed_at).getTime() >= monthStart,
  ).length;
  const twoColumns = width >= layout.desktopBreakpoint;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="overline">Mall management</AppText>
          <AppText variant="title" accessibilityRole="header">
            All reports
          </AppText>
        </View>
        {notificationsHref ? <NotificationBell href={notificationsHref} /> : null}
      </View>

      {data ? (
        <CountCards
          counts={[
            {
              label: 'Pending',
              value: tickets.filter((t) => statusGroup(t.status) === 'pending').length,
              tone: 'amber',
            },
            {
              label: 'In progress',
              value: tickets.filter((t) => statusGroup(t.status) === 'in_progress').length,
              tone: 'blue',
            },
            { label: 'Done this month', value: doneThisMonth, tone: 'green' },
          ]}
        />
      ) : null}
      <SearchField value={search} onChangeText={setSearch} placeholder="Search store, issue, location or report ID" />
      <FilterTabs options={filters} value={filter} onChange={setFilter} />
      <LoadState loading={loading} error={error} onRetry={reload} />

      {data && shown.length === 0 ? (
        <EmptyState
          icon={search ? 'search' : 'check-circle'}
          title={search ? 'No reports match your search' : 'No reports in this view'}
          message={search ? 'Try a store name like "UNIQLO" or a report ID like "MR-1042".' : undefined}
        />
      ) : null}

      <View style={[styles.list, twoColumns && styles.grid]}>
        {shown.map((ticket) => (
          <View key={ticket.report_id} style={twoColumns && styles.gridItem}>
            <TicketCard
              ticket={ticket}
              variant="staff"
              onPress={() => router.push(`${basePath}/${ticket.report_id}`)}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}

function matches(ticket: TicketWithPeople, query: string): boolean {
  return (
    ticket.ticket_number.toLowerCase().includes(query) ||
    String(ticket.report_id).includes(query) ||
    ticket.title.toLowerCase().includes(query) ||
    ticket.location.toLowerCase().includes(query) ||
    ticket.issue_category.toLowerCase().includes(query) ||
    (ticket.store?.store_name.toLowerCase().includes(query) ?? false)
  );
}

const byFinishedNewest = (a: TicketWithPeople, b: TicketWithPeople) =>
  new Date(b.completed_at ?? b.updated_at).getTime() - new Date(a.completed_at ?? a.updated_at).getTime();

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  list: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs, gap: 0, rowGap: spacing.sm },
  gridItem: { width: '50%', paddingHorizontal: spacing.xs },
});
