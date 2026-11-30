import { router, type Href } from 'expo-router';

import { IconButton } from '@/components/IconButton';
import { useAuth } from '@/lib/auth-context';
import { countUnread } from '@/lib/notifications';
import { useRealtime } from '@/lib/realtime';
import { useLoader } from '@/lib/use-loader';

// Bell with a dot when there are unread notifications. Updates live.
export function NotificationBell({ href }: { href: Href }) {
  const { session } = useAuth();
  const { data: unread, reload } = useLoader(countUnread, []);
  useRealtime(['notifications'], reload, session ? `user_id=eq.${session.user.id}` : undefined);

  const count = unread ?? 0;
  return (
    <IconButton
      icon="bell"
      label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
      variant="outline"
      showDot={count > 0}
      onPress={() => router.push(href)}
    />
  );
}
