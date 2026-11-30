import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { AuthPage } from '@/components/AuthPage';
import { Button } from '@/components/Button';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LetterMark } from '@/components/LetterMark';
import { TextField } from '@/components/TextField';
import { signIn } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { isValidEmail } from '@/lib/validation';
import { colors, spacing } from '@/theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const nextErrors = {
      email: !email.trim() ? 'Enter your email.' : !isValidEmail(email) ? 'Enter a valid email address.' : undefined,
      password: !password ? 'Enter your password.' : undefined,
    };
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.email || nextErrors.password) return;

    setLoading(true);
    try {
      // On success the app moves to the right home screen by itself (see app/_layout.tsx).
      await signIn(email, password);
    } catch (error) {
      setFormError(friendlyError(error));
      setLoading(false);
    }
  };

  return (
    <AuthPage
      footer={
        <>
          <Button label="Log in" onPress={handleLogin} loading={loading} />
          <AppText variant="caption" style={styles.center}>
            Accounts are created by mall management.
          </AppText>
        </>
      }
    >
      <View style={styles.heading}>
        <LetterMark />
        <AppText variant="overline">AEON Mall BSD City</AppText>
        <AppText variant="title" accessibilityRole="header">
          Tenant Operations
        </AppText>
        <AppText variant="body" color={colors.textSecondary}>
          Log in to report maintenance problems and read mall announcements.
        </AppText>
      </View>

      {formError ? <ErrorMessage message={formError} /> : null}

      <TextField
        label="Email"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setErrors((e) => ({ ...e, email: undefined }));
        }}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <View style={styles.passwordGroup}>
        <TextField
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrors((e) => ({ ...e, password: undefined }));
          }}
          error={errors.password}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleLogin}
        />
        <View style={styles.forgot}>
          <Button label="Forgot password?" variant="link" onPress={() => router.push('/forgot-password')} />
        </View>
      </View>
    </AuthPage>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm, marginBottom: spacing.sm },
  passwordGroup: { gap: spacing.xs },
  forgot: { alignItems: 'flex-end' },
  center: { textAlign: 'center' },
});
