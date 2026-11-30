import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { AuthPage } from '@/components/AuthPage';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { PhoneColumn } from '@/components/PhoneColumn';
import { TextField } from '@/components/TextField';
import { signOut, updatePassword } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { colors, spacing } from '@/theme';

export default function ResetPasswordScreen() {
  const { session, finishRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // The reset link logs the user in. Without a session the link was old or already used.
  if (!session) {
    return (
      <PhoneColumn>
        <AuthPage footer={<Button label="Back to log in" onPress={finishRecovery} />}>
          <AppText variant="title" accessibilityRole="header">
            This link has expired
          </AppText>
          <AppText variant="body" color={colors.textSecondary}>
            Reset links only work once and for a short time. Go back to log in and ask for a new link.
          </AppText>
        </AuthPage>
      </PhoneColumn>
    );
  }

  const handleSave = async () => {
    const nextErrors = {
      password:
        password.length < MIN_PASSWORD_LENGTH ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined,
      confirm: confirm !== password ? 'The two passwords do not match.' : undefined,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.password || nextErrors.confirm) return;

    setLoading(true);
    try {
      await updatePassword(password);
      // Now the user is logged in with the new password and goes to their home screen.
      finishRecovery();
    } catch (error) {
      setFormError(friendlyError(error));
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    await signOut().catch(() => undefined);
    finishRecovery();
  };

  return (
    <PhoneColumn>
      <AuthPage
        footer={
          <>
            <Button label="Save new password" onPress={handleSave} loading={loading} />
            <Button label="Cancel" variant="secondary" onPress={handleCancel} />
          </>
        }
      >
        <View style={styles.heading}>
          <AppText variant="title" accessibilityRole="header">
            Set a new password
          </AppText>
          <AppText variant="body" color={colors.textSecondary}>
            For {session.user.email}
          </AppText>
        </View>

        {formError ? <ErrorMessage message={formError} /> : null}

        <TextField
          label="New password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <TextField
          label="Type it again"
          value={confirm}
          onChangeText={setConfirm}
          error={errors.confirm}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={handleSave}
        />
      </AuthPage>
    </PhoneColumn>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
});
