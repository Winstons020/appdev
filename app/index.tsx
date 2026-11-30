import { Redirect } from 'expo-router';

import { LoadingScreen } from '@/components/LoadingScreen';
import { homeForRole } from '@/lib/auth';
import { useAuth } from '@/lib/auth-context';

// Sends everyone to the right place: login, new password, or their role's home.
export default function Index() {
  const { status, profile } = useAuth();

  if (status === 'signedOut') return <Redirect href="/login" />;
  if (status === 'recovering') return <Redirect href="/reset-password" />;
  if (status === 'signedIn' && profile) return <Redirect href={homeForRole[profile.role]} />;
  return <LoadingScreen />;
}
