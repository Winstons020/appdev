import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnnouncementCard } from '@/components/AnnouncementCard';
import { AppText } from '@/components/AppText';
import { EmptyState } from '@/components/EmptyState';
import { FilterTabs } from '@/components/FilterTabs';
import { LoadState } from '@/components/LoadState';
import { Pagination } from '@/components/Pagination';
import { SearchField } from '@/components/SearchField';
import { ANNOUNCEMENT_CATEGORIES, ANNOUNCEMENTS_PER_PAGE, listAnnouncements } from '@/lib/announcements';
import { useRealtime } from '@/lib/realtime';
import { useLoader } from '@/lib/use-loader';
import { spacing } from '@/theme';
import type { AnnouncementCategory } from '@/types/database';

type Category = 'all' | AnnouncementCategory;

const categoryTabs: { value: Category; label: string }[] = [
  { value: 'all', label: 'All' },
  ...ANNOUNCEMENT_CATEGORIES.map((c) => ({ value: c, label: c })),
];

// Search, category tabs and pages, so a long list of announcements stays easy to use.
// Important announcements are always shown first.
export function AnnouncementBrowser({ newIds }: { newIds?: Set<number | null> }) {
  const [category, setCategory] = useState<Category>('all');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Search after the user stops typing for a moment, not on every key.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, error, loading, reload } = useLoader(
    () => listAnnouncements({ category: category === 'all' ? null : category, search, page }),
    [category, search, page],
  );
  useRealtime(['announcements'], reload);

  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / ANNOUNCEMENTS_PER_PAGE));
  const filtered = category !== 'all' || search.trim() !== '';

  return (
    <View style={styles.wrapper}>
      <SearchField value={searchText} onChangeText={setSearchText} placeholder="Search announcements" />
      <FilterTabs
        options={categoryTabs}
        value={category}
        onChange={(value) => {
          setCategory(value);
          setPage(1);
        }}
      />
      <LoadState loading={loading} error={error} onRetry={reload} />

      {data ? (
        <AppText variant="caption">
          {data.total === 0 ? 'No announcements' : `${data.total} announcement${data.total === 1 ? '' : 's'}`}
          {filtered ? ' found' : ''}
        </AppText>
      ) : null}

      {data && data.total === 0 ? (
        <EmptyState
          icon={filtered ? 'search' : 'volume-2'}
          title={filtered ? 'Nothing matches' : 'No announcements yet'}
          message={filtered ? 'Try other words, or choose "All".' : 'News from mall management will show up here.'}
        />
      ) : null}

      <View style={styles.list}>
        {data?.rows.map((a) => (
          <AnnouncementCard key={a.announcement_id} announcement={a} isNew={newIds?.has(a.announcement_id)} />
        ))}
      </View>

      <Pagination page={page} pageCount={pageCount} onChange={setPage} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.lg },
  list: { gap: spacing.sm },
});
