import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Pill } from '@/components/StatusChip';
import { formatDate } from '@/lib/format';
import { colors, spacing } from '@/theme';
import type { Announcement, AnnouncementType } from '@/types/database';

const typeTone: Record<AnnouncementType, 'red' | 'blue' | 'grey'> = {
  Important: 'red',
  Event: 'blue',
  General: 'grey',
};

export function AnnouncementCard({ announcement, isNew = false }: { announcement: Announcement; isNew?: boolean }) {
  return (
    <Card style={[styles.card, isNew && styles.newCard]}>
      <View style={styles.top}>
        <Pill label={announcement.type} tone={typeTone[announcement.type]} />
        <AppText variant="caption">{formatDate(announcement.created_at)}</AppText>
      </View>
      <AppText variant="bodyStrong">{announcement.title}</AppText>
      <AppText variant="body" color={colors.textSecondary}>
        {announcement.content}
      </AppText>
      {isNew ? (
        <AppText variant="label" color={colors.danger}>
          New
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  newCard: { borderColor: colors.accent },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
