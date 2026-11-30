import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { spacing } from '@/theme';

type Props = { page: number; pageCount: number; onChange: (page: number) => void };

export function Pagination({ page, pageCount, onChange }: Props) {
  if (pageCount <= 1) return null;
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {page > 1 ? <Button label="Previous" variant="secondary" onPress={() => onChange(page - 1)} /> : null}
      </View>
      <AppText variant="label" accessibilityRole="text">
        Page {page} of {pageCount}
      </AppText>
      <View style={styles.side}>
        {page < pageCount ? <Button label="Next" variant="secondary" onPress={() => onChange(page + 1)} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  side: { width: 120 },
});
