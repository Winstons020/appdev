import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/LoadingScreen';
import { PopupNotifier } from '@/components/PopupNotifier';
import { NoProfileScreen } from '@/components/screens/NoProfileScreen';
import { AuthProvider, useAuth } from '@/lib/auth-context';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold });

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

// Route guard. Each role folder only exists while its guard is true.
// Opening a route you may not see sends you to "index", which redirects
// to the login screen or to your own home screen.
// This only controls screens; the real protection is RLS in the database.
function RootNavigator() {
  const { status, profile } = useAuth();

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'noProfile') return <NoProfileScreen />;

  const role = status === 'signedIn' ? profile?.role : undefined;

  return (
    <>
      {status === 'signedIn' ? <PopupNotifier /> : null}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'recovering'}>
          <Stack.Screen name="reset-password" options={{ title: 'Set a new password' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'tenant'}>
          <Stack.Screen name="tenant" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'technician'}>
          <Stack.Screen name="technician" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'admin'}>
          <Stack.Screen name="admin" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'management'}>
          <Stack.Screen name="management" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
