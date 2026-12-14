import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AnnouncementCard } from '@/components/AnnouncementCard';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { CountCards } from '@/components/CountCards';
import { EmptyState } from '@/components/EmptyState';
import { LoadState } from '@/components/LoadState';
import { NotificationBell } from '@/components/NotificationBell';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { StatusChip } from '@/components/StatusChip';
import { listAnnouncements } from '@/lib/announcements';
import { useProfile } from '@/lib/auth-context';
import { formatDate, greeting } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import { statusGroup } from '@/lib/ticket-status';
import { listTickets } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { colors, radius, spacing } from '@/theme';

export default function TenantHomeScreen() {
  const profile = useProfile();
  const { data, error, loading, reload } = useLoader(
    () =>
      Promise.all([listTickets(), listAnnouncements(1)]).then(([tickets, announcements]) => ({
        tickets,
        announcements,
      })),
    [],
  );
  useRealtime(['maintenance_reports', 'announcements'], reload);

  const tickets = data?.tickets ?? [];
  const count = (group: ReturnType<typeof statusGroup>) =>
    tickets.filter((t) => statusGroup(t.status) === group).length;
  const latest = data?.announcements[0];
  const awaiting = tickets.filter((t) => t.status === 'completed');

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.flex}>
          <AppText variant="caption">{greeting()},</AppText>
          <AppText variant="title">{profile.full_name}</AppText>
          <AppText variant="caption">
            {profile.store?.store_name} · {profile.store?.unit_location}
          </AppText>
        </View>
        <NotificationBell href="/tenant/notifications" />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/tenant/tickets/new')}
        style={({ pressed }) => [styles.report, pressed && styles.reportPressed]}
      >
        <View style={styles.reportIcon}>
          <Feather name="plus" size={22} color={colors.onAccent} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyStrong" color={colors.onAccent}>
            Report a problem
          </AppText>
          <AppText variant="caption" color={colors.onAccent}>
            Broken light, AC, leak or anything else
          </AppText>
        </View>
      </Pressable>

      <LoadState loading={loading} error={error} onRetry={reload} />

      {data ? (
        <>
          <CountCards
            counts={[
              { label: 'Pending', value: count('pending'), tone: 'amber' },
              { label: 'In progress', value: count('in_progress'), tone: 'blue' },
              { label: 'Completed', value: count('completed'), tone: 'green' },
            ]}
          />

          {awaiting.length > 0 ? (
            <>
              <SectionHeader title="Action required: check repairs" />
              <Card style={styles.list}>
                {awaiting.map((ticket, index) => (
                  <Pressable key={ticket.report_id} accessibilityRole="button"
                    onPress={() => router.push(`/tenant/tickets/${ticket.report_id}`)}
                    style={[styles.row, index > 0 && styles.rowDivider]}>
                    <View style={styles.flex}>
                      <AppText variant="label">{ticket.title}</AppText>
                      <AppText variant="caption">{ticket.ticket_number} · Confirm fix or reopen</AppText>
                    </View>
                    <Feather name="chevron-right" size={20} color={colors.accent} />
                  </Pressable>
                ))}
              </Card>
            </>
          ) : null}
          <SectionHeader title="Recent reports" onSeeAll={() => router.navigate('/tenant/tickets')} />
          {tickets.length === 0 ? (
            <Card>
              <EmptyState
                icon="clipboard"
                title="No reports yet"
                message="Tap Report a problem when something in your store needs fixing."
              />
            </Card>
          ) : (
            <Card style={styles.list}>
              {tickets.slice(0, 2).map((ticket, index) => (
                <Pressable
                  key={ticket.report_id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/tenant/tickets/${ticket.report_id}`)}
                  style={[styles.row, index > 0 && styles.rowDivider]}
                >
                  <View style={styles.flex}>
                    <AppText variant="label" numberOfLines={1}>
                      {ticket.title}
                    </AppText>
                    <AppText variant="caption">
                      #{ticket.ticket_number} · {formatDate(ticket.created_at)}
                    </AppText>
                  </View>
                  <StatusChip status={ticket.status} />
                </Pressable>
              ))}
            </Card>
          )}

          <SectionHeader title="Latest announcement" onSeeAll={() => router.navigate('/tenant/news')} />
          {latest ? (
            <AnnouncementCard announcement={latest} />
          ) : (
            <Card>
              <EmptyState icon="volume-2" title="No announcements yet" />
            </Card>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  report: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  reportPressed: { backgroundColor: colors.accentPressed },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  list: { paddingVertical: spacing.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingVertical: spacing.sm },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
});
