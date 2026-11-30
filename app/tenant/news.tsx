import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnnouncementCard } from '@/components/AnnouncementCard';
import { EmptyState } from '@/components/EmptyState';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { listAnnouncements } from '@/lib/announcements';
import { listNotifications, markAllRead } from '@/lib/notifications';
import { useRealtime } from '@/lib/realtime';
import { useLoader } from '@/lib/use-loader';
import { spacing } from '@/theme';

export default function TenantNewsScreen() {
  const { data, error, loading, reload } = useLoader(
    () =>
      Promise.all([listAnnouncements(), listNotifications()]).then(([announcements, notifications]) => ({
        announcements,
        // An announcement is "New" while its notification is still unread.
        unreadIds: new Set(
          notifications.filter((n) => n.type === 'announcement' && !n.is_read).map((n) => n.announcement_id),
        ),
      })),
    [],
  );
  useRealtime(['announcements'], reload);

  // Opening this page counts as reading the announcements. The "New" labels stay
  // visible until the user leaves, so they can still see what was new.
  const marked = useRef(false);
  useEffect(() => {
    if (!data || data.unreadIds.size === 0 || marked.current) return;
    marked.current = true;
    markAllRead('announcement').catch(() => {
      marked.current = false;
    });
  }, [data]);

  return (
    <Screen>
      <ScreenHeader title="Announcements" caption="From AEON Mall BSD City management" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && data.announcements.length === 0 ? (
        <EmptyState
          icon="volume-2"
          title="No announcements yet"
          message="News from mall management will show up here."
        />
      ) : null}
      <View style={styles.list}>
        {data?.announcements.map((a) => (
          <AnnouncementCard key={a.announcement_id} announcement={a} isNew={data.unreadIds.has(a.announcement_id)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
