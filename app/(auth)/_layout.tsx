import { Stack } from 'expo-router';

import { PhoneColumn } from '@/components/PhoneColumn';
import { colors } from '@/theme';

export default function AuthLayout() {
  return (
    <PhoneColumn>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }}>
        <Stack.Screen name="login" options={{ title: 'Log in' }} />
        <Stack.Screen name="forgot-password" options={{ title: 'Forgot password' }} />
      </Stack>
    </PhoneColumn>
  );
}
