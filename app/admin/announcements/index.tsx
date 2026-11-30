import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AnnouncementCard } from '@/components/AnnouncementCard';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { listAnnouncements } from '@/lib/announcements';
import { useLoader } from '@/lib/use-loader';
import { spacing } from '@/theme';

export default function AdminAnnouncementsScreen() {
  const { data, error, loading, reload } = useLoader(() => listAnnouncements(), []);

  return (
    <Screen>
      <ScreenHeader title="Announcements" caption="Sent to all tenants" />
      <Button label="New announcement" onPress={() => router.push('/admin/announcements/new')} />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && data.length === 0 ? (
        <EmptyState
          icon="volume-2"
          title="No announcements yet"
          message="Post one to tell every tenant about mall news."
        />
      ) : null}
      <View style={styles.list}>
        {data?.map((a) => (
          <AnnouncementCard key={a.announcement_id} announcement={a} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
