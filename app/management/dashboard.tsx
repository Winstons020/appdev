import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BarList } from '@/components/BarList';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Pill } from '@/components/StatusChip';
import { getDashboardStats } from '@/lib/dashboard';
import { useRealtime } from '@/lib/realtime';
import { DAYS_FIXED_TO_COMPLETE, statusLabel, statusTone } from '@/lib/ticket-status';
import { CATEGORIES } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { colors, layout, spacing } from '@/theme';
import type { TicketStatus } from '@/types/database';

// Everything not yet complete. Fixed reports are still watched for 14 days.
const OPEN_STATUSES: TicketStatus[] = ['pending', 'reopened', 'approved', 'ongoing', 'fixed'];

const hours = (value: number | null) => (value === null ? 'No data' : `${value} h`);

export default function DashboardScreen() {
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useLoader(getDashboardStats, []);
  useRealtime(['maintenance_reports'], reload);
  const wide = width >= layout.desktopBreakpoint;

  const openTotal = data ? OPEN_STATUSES.reduce((sum, s) => sum + (data.open_by_status[s] ?? 0), 0) : 0;
  const categoryRows = data
    ? CATEGORIES.map((category) => ({
        label: category,
        value: data.by_category.find((c) => c.category === category)?.count ?? 0,
      }))
    : [];

  return (
    <Screen>
      <ScreenHeader title="Dashboard" caption="Times, breaches and categories cover the last 30 days" />
      <LoadState loading={loading} error={error} onRetry={reload} />

      {data ? (
        <>
          <View style={[styles.tiles, wide && styles.tilesWide]}>
            <Tile label="Open tickets" value={String(openTotal)} note="Not complete yet" />
            <Tile
              label="SLA breaches"
              value={String(data.sla_breaches)}
              note="Finished late or still open past the target"
              alert={data.sla_breaches > 0}
            />
            <Tile
              label="Average first response"
              value={hours(data.avg_first_response_hours)}
              note="Report sent to technician assigned"
            />
            <Tile
              label="Average time to fix"
              value={hours(data.avg_completion_hours)}
              note="Report sent to marked as fixed"
            />
          </View>

          <View style={[styles.columns, wide && styles.columnsWide]}>
            <Card style={wide && styles.column}>
              <AppText variant="bodyStrong" accessibilityRole="header">
                Open tickets by status
              </AppText>
              {OPEN_STATUSES.map((status) => (
                <View key={status} style={styles.statusRow}>
                  <Pill label={statusLabel[status]} tone={statusTone[status]} />
                  <AppText variant="bodyStrong">{data.open_by_status[status] ?? 0}</AppText>
                </View>
              ))}
              <AppText variant="caption">
                Fixed reports become complete after {DAYS_FIXED_TO_COMPLETE} days if the problem does not come back.
              </AppText>
            </Card>

            <Card style={wide && styles.column}>
              <AppText variant="bodyStrong" accessibilityRole="header">
                Tickets by category
              </AppText>
              <BarList rows={categoryRows} unit="tickets" />
            </Card>
          </View>

          <Card>
            <AppText variant="bodyStrong" accessibilityRole="header">
              Repeat faults
            </AppText>
            <AppText variant="caption">
              Same store and same category 3 or more times. These may need a bigger repair.
            </AppText>
            {data.repeat_faults.length === 0 ? (
              <EmptyState icon="check-circle" title="No repeat faults" />
            ) : (
              <View>
                <View style={[styles.tableRow, styles.tableHead]}>
                  <AppText variant="caption" style={styles.flex}>
                    Store
                  </AppText>
                  <AppText variant="caption" style={styles.flex}>
                    Category
                  </AppText>
                  <AppText variant="caption" style={styles.count}>
                    Reports
                  </AppText>
                </View>
                {data.repeat_faults.map((fault) => (
                  <View key={`${fault.store_name}-${fault.category}`} style={styles.tableRow}>
                    <AppText variant="label" style={styles.flex}>
                      {fault.store_name}
                    </AppText>
                    <AppText variant="body" style={styles.flex}>
                      {fault.category}
                    </AppText>
                    <AppText variant="bodyStrong" color={colors.danger} style={styles.count}>
                      {fault.count}
                    </AppText>
                  </View>
                ))}
              </View>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Tile({ label, value, note, alert = false }: { label: string; value: string; note: string; alert?: boolean }) {
  return (
    <Card style={styles.tile}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="title" color={alert ? colors.danger : colors.text}>
        {value}
      </AppText>
      <AppText variant="caption">{note}</AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tilesWide: { flexWrap: 'nowrap' },
  tile: { flexGrow: 1, flexBasis: 160, gap: 2 },
  columns: { gap: spacing.lg },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  tableHead: { borderBottomWidth: 1, borderBottomColor: colors.border },
  flex: { flex: 1 },
  count: { width: 64, textAlign: 'right' },
});
