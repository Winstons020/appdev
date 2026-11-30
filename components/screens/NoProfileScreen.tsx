import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { AuthPage } from '@/components/AuthPage';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PhoneColumn } from '@/components/PhoneColumn';
import { signOut } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';
import { colors } from '@/theme';

// Shown when the login works but the profile could not be loaded,
// or staff have not created a profile for this login yet.
export function NoProfileScreen() {
  const { profileError, reloadProfile } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut().catch(() => undefined);
    setLoggingOut(false);
  };

  return (
    <PhoneColumn>
      <AuthPage
        footer={
          <>
            {profileError ? <Button label="Try again" onPress={reloadProfile} /> : null}
            <Button label="Log out" variant="secondary" onPress={handleLogout} loading={loggingOut} />
          </>
        }
      >
        <AppText variant="title" accessibilityRole="header">
          {profileError ? 'Could not load your account' : 'Your account is not set up yet'}
        </AppText>
        {profileError ? (
          <ErrorMessage message={profileError} />
        ) : (
          <AppText variant="body" color={colors.textSecondary}>
            Your login works, but it is not linked to a store or role yet. Please contact Tenant Relations.
          </AppText>
        )}
      </AuthPage>
    </PhoneColumn>
  );
}
