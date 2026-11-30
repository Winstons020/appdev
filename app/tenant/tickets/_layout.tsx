import { Stack } from 'expo-router';

export default function TenantTicketsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'My reports' }} />
      <Stack.Screen name="new" options={{ title: 'New report' }} />
      <Stack.Screen name="[id]" options={{ title: 'Report' }} />
    </Stack>
  );
}
