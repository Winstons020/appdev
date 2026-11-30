import { Tabs } from 'expo-router/js-tabs';

import { PhoneColumn } from '@/components/PhoneColumn';
import { TabBar, type TabItem } from '@/components/TabBar';

const tabs: TabItem[] = [
  { name: 'jobs', label: 'My jobs', icon: 'tool' },
  { name: 'profile', label: 'Profile', icon: 'user' },
];

export default function TechnicianLayout() {
  return (
    <PhoneColumn>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} items={tabs} />}>
        <Tabs.Screen name="jobs" options={{ title: 'My jobs' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="notifications" options={{ title: 'Notifications' }} />
      </Tabs>
    </PhoneColumn>
  );
}
