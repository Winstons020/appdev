import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PopupSetting } from '@/components/PopupSetting';
import { Screen } from '@/components/Screen';
import { roleLabel, signOut } from '@/lib/auth';
import { useProfile } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme';

// Same profile page for every role.
export function ProfileScreen() {
  const profile = useProfile();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLoggingOut(true);
    setError(null);
    try {
      // After logout the route guard sends the user back to the login screen.
      await signOut();
    } catch (err) {
      setError(friendlyError(err));
      setLoggingOut(false);
    }
  };

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        Profile
      </AppText>

      <Card>
        <Detail label="Name" value={profile.full_name} />
        <Detail label="Role" value={roleLabel[profile.role]} />
        {profile.store ? (
          <Detail label="Store" value={`${profile.store.store_name} · ${profile.store.unit_location ?? ''}`} />
        ) : (
          <Detail label="Department" value={profile.department ?? 'Not set'} />
        )}
        <Detail label="Email" value={profile.email} />
      </Card>

      {profile.role !== 'management' ? <PopupSetting /> : null}

      <AppText variant="caption">
        Your details are managed by Tenant Relations. Contact them if something is wrong.
      </AppText>

      {error ? <ErrorMessage message={error} /> : null}

      <View style={styles.logout}>
        <Button label="Log out" variant="secondary" onPress={handleLogout} loading={loggingOut} />
      </View>
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  detail: { gap: 2 },
  logout: { marginTop: spacing.sm },
});
