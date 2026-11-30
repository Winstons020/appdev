import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { FilterTabs } from '@/components/FilterTabs';
import { LoadState } from '@/components/LoadState';
import { NotificationBell } from '@/components/NotificationBell';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TicketCard } from '@/components/TicketCard';
import { useRealtime } from '@/lib/realtime';
import { compareByDueTime, compareNewestFirst, isOpen, isOverdue } from '@/lib/ticket-status';
import { listTickets } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { spacing } from '@/theme';

type Filter = 'todo' | 'done';

export default function MyJobsScreen() {
  const [filter, setFilter] = useState<Filter>('todo');
  // RLS only returns jobs assigned to this technician.
  const { data, error, loading, reload } = useLoader(listTickets, []);
  useRealtime(['maintenance_reports'], reload);

  const all = data ?? [];
  const todo = all.filter(isOpen).sort(compareByDueTime);
  const done = all.filter((t) => !isOpen(t)).sort(compareNewestFirst);
  const shown = filter === 'todo' ? todo : done;
  const overdueCount = todo.filter((t) => isOverdue(t)).length;

  return (
    <Screen>
      <ScreenHeader
        title="My jobs"
        caption={
          data
            ? overdueCount > 0
              ? `${todo.length} to do, ${overdueCount} overdue`
              : `${todo.length} to do`
            : undefined
        }
        right={<NotificationBell href="/technician/notifications" />}
      />
      <FilterTabs
        options={[
          { value: 'todo', label: `To do (${todo.length})` },
          { value: 'done', label: 'Done' },
        ]}
        value={filter}
        onChange={setFilter}
      />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && shown.length === 0 ? (
        <EmptyState
          icon={filter === 'todo' ? 'check-circle' : 'clipboard'}
          title={filter === 'todo' ? 'No jobs right now' : 'No finished jobs yet'}
          message={filter === 'todo' ? 'New jobs from Tenant Relations will show up here.' : undefined}
        />
      ) : null}
      <View style={styles.list}>
        {shown.map((ticket) => (
          <TicketCard
            key={ticket.report_id}
            ticket={ticket}
            variant="technician"
            onPress={() => router.push(`/technician/jobs/${ticket.report_id}`)}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
