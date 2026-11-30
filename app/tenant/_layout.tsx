import { Tabs } from 'expo-router/js-tabs';

import { PhoneColumn } from '@/components/PhoneColumn';
import { TabBar, type TabItem } from '@/components/TabBar';

const tabs: TabItem[] = [
  { name: 'home', label: 'Home', icon: 'home' },
  { name: 'tickets', label: 'Reports', icon: 'clipboard' },
  { name: 'news', label: 'News', icon: 'volume-2' },
  { name: 'profile', label: 'Profile', icon: 'user' },
];

export default function TenantLayout() {
  return (
    <PhoneColumn>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} items={tabs} />}>
        <Tabs.Screen name="home" options={{ title: 'Home' }} />
        <Tabs.Screen name="tickets" options={{ title: 'My reports' }} />
        <Tabs.Screen name="news" options={{ title: 'Announcements' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        <Tabs.Screen name="notifications" options={{ title: 'Notifications' }} />
      </Tabs>
    </PhoneColumn>
  );
}
