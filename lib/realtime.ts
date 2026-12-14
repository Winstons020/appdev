import { useEffect, useRef } from 'react';

import { AppState } from 'react-native';
import { supabase } from '@/lib/supabase';

type Table = 'maintenance_reports' | 'report_updates' | 'notifications' | 'announcements';

// Calls onChange whenever a row in one of these tables changes.
// Supabase Realtime still applies RLS, so users only hear about rows they may see.
export function useRealtime(tables: Table[], onChange: () => void, filter?: string) {
  const callback = useRef(onChange);
  callback.current = onChange;
  const key = tables.join(',') + (filter ?? '');

  useEffect(() => {
    let channel = supabase.channel(`live:${key}:${Math.random().toString(36).slice(2)}`);
    for (const table of tables) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () =>
        callback.current(),
      );
    }
    channel.subscribe(status => { if (status === 'SUBSCRIBED') callback.current(); });
    const appState = AppState.addEventListener('change', state => { if (state === 'active') callback.current(); });
    return () => {
      appState.remove();
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
