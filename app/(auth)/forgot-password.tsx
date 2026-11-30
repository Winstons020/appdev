import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { AuthPage } from '@/components/AuthPage';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { TextField } from '@/components/TextField';
import { sendPasswordReset } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { isValidEmail } from '@/lib/validation';
import { colors, spacing } from '@/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    const error = !email.trim() ? 'Enter your email.' : !isValidEmail(email) ? 'Enter a valid email address.' : null;
    setEmailError(error);
    setFormError(null);
    if (error) return;

    setLoading(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  return (
    <AuthPage
      footer={
        sent ? (
          <Button label="Back to log in" onPress={goBack} />
        ) : (
          <>
            <Button label="Send reset link" onPress={handleSend} loading={loading} />
            <Button label="Back to log in" variant="secondary" onPress={goBack} />
          </>
        )
      }
    >
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          Reset your password
        </AppText>
        <AppText variant="body" color={colors.textSecondary}>
          {sent
            ? 'If this email has an account, we sent a link to set a new password. Check your inbox and spam folder.'
            : 'Enter the email you use to log in. We will send you a link to set a new password.'}
        </AppText>
      </View>

      {formError ? <ErrorMessage message={formError} /> : null}

      {sent ? null : (
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={emailError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
      )}
    </AuthPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
});
