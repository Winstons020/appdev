import { Tabs } from 'expo-router/js-tabs';

import { StaffTabs } from '@/components/StaffTabs';
import type { TabItem } from '@/components/TabBar';

const tabs: TabItem[] = [
  { name: 'dashboard', label: 'Dashboard', icon: 'bar-chart-2' },
  { name: 'tickets', label: 'Reports', icon: 'clipboard' },
  { name: 'profile', label: 'Profile', icon: 'user' },
];

export default function ManagementLayout() {
  return (
    <StaffTabs tabs={tabs} caption="Management">
      <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="tickets" options={{ title: 'All reports' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </StaffTabs>
  );
}
