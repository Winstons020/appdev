import Feather from '@expo/vector-icons/Feather';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LetterMark } from '@/components/LetterMark';
import { colors, layout, radius, spacing } from '@/theme';

export type TabItem = {
  // Route name inside the role folder, for example "home" or "tickets".
  name: string;
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
};

type Props = BottomTabBarProps & {
  items: TabItem[];
  // Wide desktop screens show a side menu instead of a bottom bar.
  sidebar?: boolean;
  sidebarCaption?: string;
};

export function TabBar({ state, emitter, navigateToTab, insets, items, sidebar = false, sidebarCaption }: Props) {
  const focusedRoute = state.routes[state.index];
  const focusedName = focusedRoute?.name;

  // On phones the bottom bar is hidden on screens inside a tab (forms, details),
  // like in the design. Those screens have a back button instead.
  const nested = (focusedRoute as { state?: { index?: number; routes?: { name: string }[] } } | undefined)?.state;
  const nestedName = nested?.routes?.[nested.index ?? 0]?.name;
  const onInnerScreen =
    (nestedName !== undefined && nestedName !== 'index') || !items.some((i) => i.name === focusedName);
  if (!sidebar && onInnerScreen) return null;

  const buttons = items.map((item) => {
    const route = state.routes.find((r) => r.name === item.name);
    if (!route) return null;
    const focused = focusedName === item.name;
    const tint = focused ? colors.accent : colors.textSecondary;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return (
      <Pressable
        key={item.name}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        aria-selected={focused}
        onPress={onPress}
        style={({ pressed }) => [
          sidebar ? styles.sideItem : styles.bottomItem,
          sidebar && focused && styles.sideItemFocused,
          pressed && styles.pressed,
        ]}
      >
        <Feather name={item.icon} size={sidebar ? 20 : 22} color={tint} />
        <AppText variant={sidebar ? 'bodyStrong' : 'caption'} color={tint} style={!sidebar && styles.bottomLabel}>
          {item.label}
        </AppText>
      </Pressable>
    );
  });

  if (sidebar) {
    return (
      <View style={[styles.sidebar, { paddingTop: insets.top + spacing.xl }]}>
        <View style={styles.brand}>
          <LetterMark size={32} />
          <View>
            <AppText variant="bodyStrong">AEON TenantCare</AppText>
            {sidebarCaption ? <AppText variant="caption">{sidebarCaption}</AppText> : null}
          </View>
        </View>
        <View style={styles.sideList} accessibilityRole="tablist">
          {buttons}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, spacing.xs) }]}
      accessibilityRole="tablist"
    >
      {buttons}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
  },
  bottomItem: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomLabel: { fontSize: 11, lineHeight: 14 },
  sidebar: {
    width: layout.sideMenuWidth,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xl,
  },
  sideList: { gap: spacing.xs },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouch,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  sideItemFocused: { backgroundColor: colors.accentSoft },
  pressed: { opacity: 0.7 },
});
