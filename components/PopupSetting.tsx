import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { askForPopups, popupPermission, type PopupPermission } from '@/lib/browser-notifications';
import { spacing } from '@/theme';

const explain: Record<PopupPermission, string> = {
  unsupported: 'This browser or device does not support pop-up notifications.',
  default:
    'Get a pop-up from your browser when a report changes or a new announcement is posted, even when you are in another tab.',
  granted: 'On. You get a pop-up while AEON TenantCare is open in a tab and you are looking at something else.',
  denied:
    'Blocked in this browser. To turn them on, click the lock icon next to the web address and allow notifications.',
};

// Browsers only allow the permission question after a button press, so it lives here.
export function PopupSetting() {
  const [permission, setPermission] = useState<PopupPermission>(popupPermission);
  if (permission === 'unsupported') return null;

  return (
    <Card>
      <View style={styles.text}>
        <AppText variant="bodyStrong">Pop-up notifications</AppText>
        <AppText variant="caption">{explain[permission]}</AppText>
      </View>
      {permission === 'default' ? (
        <Button label="Turn on pop-ups" variant="secondary" onPress={async () => setPermission(await askForPopups())} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  text: { gap: spacing.xs },
});
