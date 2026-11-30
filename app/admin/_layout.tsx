import { Tabs } from 'expo-router/js-tabs';

import { StaffTabs } from '@/components/StaffTabs';
import type { TabItem } from '@/components/TabBar';

const tabs: TabItem[] = [
  { name: 'tickets', label: 'Reports', icon: 'clipboard' },
  { name: 'announcements', label: 'Announce', icon: 'volume-2' },
  { name: 'profile', label: 'Profile', icon: 'user' },
];

export default function AdminLayout() {
  return (
    <StaffTabs tabs={tabs} caption="Tenant Relations">
      <Tabs.Screen name="tickets" options={{ title: 'All reports' }} />
      <Tabs.Screen name="announcements" options={{ title: 'Announcements' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      <Tabs.Screen name="notifications" options={{ title: 'Notifications' }} />
    </StaffTabs>
  );
}
