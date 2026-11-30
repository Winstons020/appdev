import { Tabs } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

import { TabBar, type TabItem } from '@/components/TabBar';
import { layout } from '@/theme';

type Props = {
  tabs: TabItem[];
  caption: string;
  children: ReactNode;
};

// Admin and management use the full width on desktop:
// a side menu on wide screens, a bottom tab bar on phones.
export function StaffTabs({ tabs, caption, children }: Props) {
  const { width } = useWindowDimensions();
  const sidebar = width >= layout.desktopBreakpoint;

  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarPosition: sidebar ? 'left' : 'bottom' }}
      tabBar={(props) => <TabBar {...props} items={tabs} sidebar={sidebar} sidebarCaption={caption} />}
    >
      {children}
    </Tabs>
  );
}
