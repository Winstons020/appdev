import { Stack } from 'expo-router';

export default function AdminAnnouncementsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'Announcements' }} />
      <Stack.Screen name="new" options={{ title: 'New announcement' }} />
    </Stack>
  );
}
