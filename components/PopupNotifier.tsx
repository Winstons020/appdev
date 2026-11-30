import { router } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/lib/auth-context';
import { showPopup } from '@/lib/browser-notifications';
import { markRead, notificationTarget } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import type { Notification } from '@/types/database';

// Listens for new notifications for the logged-in user and shows them as browser pop-ups.
// Renders nothing.
export function PopupNotifier() {
  const { session, profile } = useAuth();
  const userId = session?.user.id;
  const role = profile?.role;

  useEffect(() => {
    if (!userId || !role) return;
    const channel = supabase
      .channel(`popups:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        (payload) => {
          const notification = payload.new as Notification;
          showPopup(notification.message, () => {
            void markRead([notification.notification_id]).catch(() => undefined);
            const target = notificationTarget(notification, role);
            if (target) router.push(target);
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, role]);

  return null;
}
