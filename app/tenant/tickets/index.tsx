import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { FilterTabs } from '@/components/FilterTabs';
import { IconButton } from '@/components/IconButton';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TicketCard } from '@/components/TicketCard';
import { useRealtime } from '@/lib/realtime';
import { groupLabel, statusGroup, type StatusGroup } from '@/lib/ticket-status';
import { listTickets } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { spacing } from '@/theme';

type Filter = 'all' | StatusGroup;

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: groupLabel.pending },
  { value: 'in_progress', label: groupLabel.in_progress },
  { value: 'completed', label: groupLabel.completed },
];

export default function MyTicketsScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const { data, error, loading, reload } = useLoader(listTickets, []);
  useRealtime(['maintenance_reports'], reload);

  const tickets = (data ?? []).filter((t) => filter === 'all' || statusGroup(t.status) === filter);

  return (
    <Screen>
      <ScreenHeader
        title="My reports"
        right={
          <IconButton
            icon="plus"
            label="Report a problem"
            variant="accent"
            onPress={() => router.push('/tenant/tickets/new')}
          />
        }
      />
      <FilterTabs options={filters} value={filter} onChange={setFilter} />
      <LoadState loading={loading} error={error} onRetry={reload} />

      {data && tickets.length === 0 ? (
        <EmptyState
          icon="clipboard"
          title={filter === 'all' ? 'No reports yet' : `No ${groupLabel[filter].toLowerCase()} reports`}
          message={filter === 'all' ? 'Tap the + button when something in your store needs fixing.' : undefined}
        />
      ) : null}

      <View style={styles.list}>
        {tickets.map((ticket) => (
          <TicketCard
            key={ticket.report_id}
            ticket={ticket}
            onPress={() => router.push(`/tenant/tickets/${ticket.report_id}`)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
