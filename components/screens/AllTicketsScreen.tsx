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
import { compareByUrgency, statusLabel } from '@/lib/ticket-status';
import { listTickets, type TicketWithPeople } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { layout, spacing } from '@/theme';

// "Pending" also holds reopened reports: both wait for Tenant Relations to approve them.
type Filter = 'pending' | 'approved' | 'ongoing' | 'fixed' | 'complete';
const filters: { value: Filter; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: statusLabel.approved },
  { value: 'ongoing', label: statusLabel.ongoing },
  { value: 'fixed', label: statusLabel.fixed },
  { value: 'complete', label: statusLabel.complete },
];
const inFilter = (status: TicketWithPeople['status'], filter: Filter) =>
  filter === 'pending' ? status === 'pending' || status === 'reopened' : status === filter;

type Props = {
  // Where a ticket opens, for example "/admin/tickets".
  basePath: '/admin/tickets' | '/management/tickets';
  notificationsHref?: Href;
};

// "All reports" list for the helpdesk (admin) and, read-only, for management.
export function AllTicketsScreen({ basePath, notificationsHref }: Props) {
  const [filter, setFilter] = useState<Filter>('pending');
  const [search, setSearch] = useState('');
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useLoader(listTickets, []);
  useRealtime(['maintenance_reports'], reload);

  const tickets = useMemo(() => data ?? [], [data]);
  const shown = useMemo(() => {
    const query = search.trim().toLowerCase().replace(/^#/, '');
    return tickets
      .filter((t) => inFilter(t.status, filter))
      .filter((t) => !query || matches(t, query))
      .sort(filter === 'fixed' || filter === 'complete' ? byFixedNewest : compareByUrgency);
  }, [tickets, filter, search]);

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const fixedThisMonth = tickets.filter((t) => t.fixed_at && new Date(t.fixed_at).getTime() >= monthStart).length;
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
              label: 'Needs approval',
              value: tickets.filter((t) => inFilter(t.status, 'pending')).length,
              tone: 'amber',
            },
            {
              label: 'Approved or ongoing',
              value: tickets.filter((t) => t.status === 'approved' || t.status === 'ongoing').length,
              tone: 'blue',
            },
            { label: 'Fixed this month', value: fixedThisMonth, tone: 'green' },
          ]}
        />
      ) : null}
      <SearchField value={search} onChangeText={setSearch} placeholder="Search store or report ID" />
      <FilterTabs options={filters} value={filter} onChange={setFilter} />
      <LoadState loading={loading} error={error} onRetry={reload} />

      {data && shown.length === 0 ? (
        <EmptyState
          icon={search ? 'search' : 'check-circle'}
          title={
            search
              ? 'No reports match your search'
              : `No ${filters.find((f) => f.value === filter)?.label.toLowerCase()} reports`
          }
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
    (ticket.store?.store_name.toLowerCase().includes(query) ?? false)
  );
}

const byFixedNewest = (a: TicketWithPeople, b: TicketWithPeople) =>
  new Date(b.fixed_at ?? b.updated_at).getTime() - new Date(a.fixed_at ?? a.updated_at).getTime();

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  list: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs, gap: 0, rowGap: spacing.sm },
  gridItem: { width: '50%', paddingHorizontal: spacing.xs },
});
