import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { spacing } from '@/theme';

type Props = {
  title: string;
  // Where to go when there is no screen to go back to (for example after a page refresh on web).
  backTo?: Parameters<typeof router.replace>[0];
  right?: ReactNode;
  caption?: string;
};

export function ScreenHeader({ title, backTo, right, caption }: Props) {
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (backTo) router.replace(backTo);
  };

  return (
    <View style={styles.row}>
      {backTo ? <IconButton icon="chevron-left" label="Go back" onPress={goBack} /> : null}
      <View style={styles.text}>
        <AppText variant={backTo ? 'heading' : 'title'} accessibilityRole="header" numberOfLines={2}>
          {title}
        </AppText>
        {caption ? <AppText variant="caption">{caption}</AppText> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
  text: { flex: 1, gap: 2 },
});
