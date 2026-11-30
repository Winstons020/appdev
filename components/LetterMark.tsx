import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { colors, fonts } from '@/theme';

// A plain letter mark. The real AEON logo is not used on purpose.
export function LetterMark({ size = 36 }: { size?: number }) {
  return (
    <View
      accessible
      accessibilityLabel="AEON TenantCare"
      style={[styles.box, { width: size, height: size, borderRadius: size * 0.22 }]}
    >
      <AppText
        style={{ fontFamily: fonts.bold, fontSize: size * 0.48, lineHeight: size * 0.62 }}
        color={colors.onAccent}
      >
        A
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
