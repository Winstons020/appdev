import { router } from 'expo-router';

import { AnnouncementBrowser } from '@/components/AnnouncementBrowser';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';

export default function AdminAnnouncementsScreen() {
  return (
    <Screen>
      <ScreenHeader title="Announcements" caption="Sent to all tenants. Removed automatically after 30 days." />
      <Button label="New announcement" onPress={() => router.push('/admin/announcements/new')} />
      <AnnouncementBrowser />
    </Screen>
  );
}
