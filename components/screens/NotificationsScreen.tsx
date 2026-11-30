import Feather from '@expo/vector-icons/Feather';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useAuth, useProfile } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { formatTimeAgo } from '@/lib/format';
import { listNotifications, markAllRead, markRead } from '@/lib/notifications';
import { useRealtime } from '@/lib/realtime';
import { useLoader } from '@/lib/use-loader';
import { colors, radius, spacing } from '@/theme';
import type { Notification, Role } from '@/types/database';

const icons = { status_change: 'refresh-cw', assignment: 'tool', announcement: 'volume-2' } as const;

// Where a tapped notification opens, for each role.
function targetFor(notification: Notification, role: Role): Href | null {
  if (notification.announcement_id && role === 'tenant') return '/tenant/news';
  if (!notification.report_id) return null;
  if (role === 'tenant') return `/tenant/tickets/${notification.report_id}`;
  if (role === 'technician') return `/technician/jobs/${notification.report_id}`;
  if (role === 'admin') return `/admin/tickets/${notification.report_id}`;
  return null;
}

const homeFor: Partial<Record<Role, Href>> = {
  tenant: '/tenant/home',
  technician: '/technician/jobs',
  admin: '/admin/tickets',
};

export function NotificationsScreen() {
  const profile = useProfile();
  const { session } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoader(listNotifications, []);
  useRealtime(['notifications'], reload, session ? `user_id=eq.${session.user.id}` : undefined);

  const unread = (data ?? []).filter((n) => !n.is_read);

  const open = async (notification: Notification) => {
    setActionError(null);
    try {
      if (!notification.is_read) await markRead([notification.notification_id]);
    } catch (err) {
      setActionError(friendlyError(err));
    }
    const target = targetFor(notification, profile.role);
    if (target) router.push(target);
    else reload();
  };

  const readAll = async () => {
    setActionError(null);
    try {
      await markAllRead();
      reload();
    } catch (err) {
      setActionError(friendlyError(err));
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Notifications" backTo={homeFor[profile.role]} />
      {unread.length > 0 ? (
        <View style={styles.readAll}>
          <Button label={`Mark all ${unread.length} as read`} variant="link" onPress={readAll} />
        </View>
      ) : null}
      {actionError ? <ErrorMessage message={actionError} /> : null}
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && data.length === 0 ? (
        <EmptyState
          icon="bell"
          title="No notifications yet"
          message="Updates about your reports and mall news will show up here."
        />
      ) : null}

      <View style={styles.list}>
        {data?.map((n) => (
          <Pressable
            key={n.notification_id}
            accessibilityRole="button"
            accessibilityLabel={`${n.is_read ? '' : 'Unread. '}${n.message}`}
            onPress={() => open(n)}
            style={({ pressed }) => [styles.item, !n.is_read && styles.unread, pressed && styles.pressed]}
          >
            <View style={[styles.icon, !n.is_read && styles.iconUnread]}>
              <Feather name={icons[n.type]} size={16} color={n.is_read ? colors.textSecondary : colors.accent} />
            </View>
            <View style={styles.flex}>
              <AppText variant={n.is_read ? 'body' : 'bodyStrong'}>{n.message}</AppText>
              <AppText variant="caption">
                {formatTimeAgo(n.created_at)}
                {n.is_read ? '' : ' · New'}
              </AppText>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  readAll: { alignItems: 'flex-end', marginTop: -spacing.sm, marginBottom: -spacing.sm },
  list: { gap: spacing.sm },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  unread: { borderColor: colors.accent },
  pressed: { backgroundColor: '#FAFAFB' },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  iconUnread: { backgroundColor: colors.accentSoft },
  flex: { flex: 1, gap: 2 },
});
