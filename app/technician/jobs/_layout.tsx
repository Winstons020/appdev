import { Stack } from 'expo-router';

export default function TechnicianJobsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'My jobs' }} />
      <Stack.Screen name="[id]" options={{ title: 'Job' }} />
    </Stack>
  );
}
