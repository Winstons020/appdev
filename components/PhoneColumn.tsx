import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, layout } from '@/theme';

// Tenant, technician and login screens are designed for phone width.
// On a wide web screen they sit in a centred phone-width column.
export function PhoneColumn({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const framed = width > layout.phoneWidth + 48;

  return (
    <View style={[styles.outer, framed && styles.outerFramed]}>
      <View style={[styles.column, framed && styles.columnFramed]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.background },
  outerFramed: { backgroundColor: colors.backdrop, alignItems: 'center' },
  column: { flex: 1, width: '100%', backgroundColor: colors.background },
  columnFramed: {
    maxWidth: layout.phoneWidth,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
});
