import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { colors, spacing } from '@/theme';

// Shown inside a screen while its data loads, or when loading failed.
export function LoadState({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <View style={styles.box}>
        <ErrorMessage message={error} />
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </View>
    );
  }
  if (loading) {
    return (
      <View style={[styles.box, styles.center]} accessibilityRole="progressbar" accessibilityLabel="Loading">
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  box: { gap: spacing.md, paddingVertical: spacing.lg },
  center: { alignItems: 'center', paddingVertical: spacing.xxl },
});
