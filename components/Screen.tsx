import type { ReactNode, RefObject } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ScrollViewRef } from '@/lib/use-field-jump';
import { colors, layout, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  // Most screens scroll. Lists that scroll by themselves pass false.
  scroll?: boolean;
  background?: string;
  // Lets a form scroll the page, for example to a field that needs fixing.
  scrollRef?: RefObject<ScrollViewRef | null>;
};

// Page wrapper: safe area at the top, page padding, and a max width on desktop.
export function Screen({ children, scroll = true, background = colors.background, scrollRef }: Props) {
  const insets = useSafeAreaInsets();
  const padding = { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl };

  if (!scroll) {
    return <View style={[styles.fill, { backgroundColor: background }, padding, styles.content]}>{children}</View>;
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={[styles.fill, { backgroundColor: background }]}
      contentContainerStyle={[styles.content, styles.scrollContent, padding]}
      keyboardShouldPersistTaps="handled"
      // Lets keyboard users focus and scroll pages that have no buttons (web).
      tabIndex={0}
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
