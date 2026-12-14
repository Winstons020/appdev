import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { AppText } from '@/components/AppText';
import { getPhotoUrl } from '@/lib/tickets';
import { colors, radius, spacing } from '@/theme';

// Render with key={path} so a different photo starts fresh.
export function TicketPhoto({ path, label = 'Photo from the tenant' }: { path: string; label?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    setUrl(null);
    let active = true;
    getPhotoUrl(path)
      .then((signed) => active && setUrl(signed))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [path, attempt]);

  if (failed) {
    return (
      <View style={[styles.frame, styles.center]}>
        <Feather name="image" size={20} color={colors.textSecondary} />
        <AppText variant="caption">Could not load the photo.</AppText>
        <Button label="Retry photo" variant="secondary" onPress={() => setAttempt(n => n + 1)} />
      </View>
    );
  }
  if (!url) {
    return (
      <View style={[styles.frame, styles.center]}>
        <ActivityIndicator color={colors.accent} accessibilityLabel="Loading photo" />
      </View>
    );
  }
  return (
    <Image
      source={{ uri: url }}
      style={styles.frame}
      resizeMode="contain"
      accessibilityLabel={label}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
});
