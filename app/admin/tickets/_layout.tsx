import { Stack } from 'expo-router';

export default function AdminTicketsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'All reports' }} />
      <Stack.Screen name="[id]" options={{ title: 'Update report' }} />
    </Stack>
  );
}
