import { useEffect, useRef } from 'react';

import { AnnouncementBrowser } from '@/components/AnnouncementBrowser';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { listNotifications, markAllRead } from '@/lib/notifications';
import { useLoader } from '@/lib/use-loader';

export default function TenantNewsScreen() {
  // An announcement is "New" while its notification is still unread.
  const { data: newIds } = useLoader(
    () =>
      listNotifications().then(
        (notifications) =>
          new Set(notifications.filter((n) => n.type === 'announcement' && !n.is_read).map((n) => n.announcement_id)),
      ),
    [],
  );

  // Opening this page counts as reading the announcements. The "New" labels stay
  // visible until the user leaves, so they can still see what was new.
  const marked = useRef(false);
  useEffect(() => {
    if (!newIds || newIds.size === 0 || marked.current) return;
    marked.current = true;
    markAllRead('announcement').catch(() => {
      marked.current = false;
    });
  }, [newIds]);

  return (
    <Screen>
      <ScreenHeader title="Announcements" caption="From AEON Mall BSD City management" />
      <AnnouncementBrowser newIds={newIds} />
    </Screen>
  );
}
