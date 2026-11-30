import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  // Most screens scroll. Lists that scroll by themselves pass false.
  scroll?: boolean;
  background?: string;
};

// Page wrapper: safe area at the top, page padding, and a max width on desktop.
export function Screen({ children, scroll = true, background = colors.background }: Props) {
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + spacing.lg };

  if (!scroll) {
    return <View style={[styles.fill, { backgroundColor: background }, padding, styles.content]}>{children}</View>;
  }

  return (
    <ScrollView
      style={[styles.fill, { backgroundColor: background }]}
      contentContainerStyle={[padding, styles.content, styles.scrollContent]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: layout.desktopContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  scrollContent: { flexGrow: 1, paddingBottom: spacing.xl },
});
