import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TextField } from '@/components/TextField';
import { TicketInfo, TicketSummary, TicketUpdates } from '@/components/ticket/TicketDetails';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import { DAYS_FIXED_TO_COMPLETE } from '@/lib/ticket-status';
import { getTicket, getTicketHistory, updateTicket, type TicketWithPeople } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { colors, spacing } from '@/theme';

export default function TenantTicketScreen() {
  const reportId = Number(useLocalSearchParams<{ id: string }>().id);
  const { data, error, loading, reload } = useLoader(
    () =>
      Promise.all([getTicket(reportId), getTicketHistory(reportId)]).then(([ticket, history]) => ({ ticket, history })),
    [reportId],
  );
  useRealtime(['maintenance_reports', 'report_updates'], reload, `report_id=eq.${reportId}`);

  const ticket = data?.ticket;

  return (
    <Screen>
      <ScreenHeader title={ticket ? `Report #${ticket.ticket_number}` : 'Report'} backTo="/tenant/tickets" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && !ticket ? <ErrorMessage message="This report does not exist, or it belongs to another store." /> : null}

      {ticket && data ? (
        <>
          <TicketSummary ticket={ticket} viewerRole="tenant" />
          <StatusPanel key={ticket.status} ticket={ticket} onDone={reload} />
          <TicketInfo ticket={ticket} viewerRole="tenant" />
          <TicketUpdates history={data.history} viewerRole="tenant" />
        </>
      ) : null}
    </Screen>
  );
}

// Tells the store where its report is. While it is "fixed", the store can say the problem is back.
function StatusPanel({ ticket, onDone }: { ticket: TicketWithPeople; onDone: () => void }) {
  const [reopening, setReopening] = useState(false);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const info: Record<TicketWithPeople['status'], string> = {
    pending: 'Waiting for Tenant Relations to check your report.',
    approved: `Approved. ${ticket.handler?.full_name ?? 'A technician'} will come to fix it.`,
    ongoing: `${ticket.handler?.full_name ?? 'A technician'} is working on it.`,
    fixed: '',
    complete: `Complete${ticket.completed_at ? ` since ${formatDate(ticket.completed_at)}` : ''}. If it happens again, please send a new report.`,
    reopened: 'You said the problem is back. Tenant Relations will check it again.',
  };

  if (ticket.status !== 'fixed') {
    return (
      <Card>
        <AppText variant="label">{info[ticket.status]}</AppText>
      </Card>
    );
  }

  const fixedAt = ticket.fixed_at ? new Date(ticket.fixed_at) : new Date();
  const completeOn = new Date(fixedAt.getTime() + DAYS_FIXED_TO_COMPLETE * 24 * 60 * 60 * 1000).toISOString();

  const reopen = async () => {
    if (note.trim().length < 3) {
      setNoteError('Tell us what is still wrong.');
      return;
    }
    setNoteError(null);
    setError(null);
    setSaving(true);
    try {
      await updateTicket({ reportId: ticket.report_id, status: 'reopened', note });
      onDone();
    } catch (err) {
      setError(friendlyError(err));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.panel}>
      <AppText variant="bodyStrong">Fixed{ticket.fixed_at ? ` on ${formatDate(ticket.fixed_at)}` : ''}</AppText>
      <AppText variant="caption">
        If the problem comes back before {formatDate(completeOn)}, tell us here. If not, the report becomes complete by
        itself on that day.
      </AppText>
      {error ? <ErrorMessage message={error} /> : null}

      {reopening ? (
        <View style={styles.buttons}>
          <TextField
            label="What is still wrong?"
            placeholder="For example: the AC is warm again after one hour."
            value={note}
            onChangeText={(text) => {
              setNote(text);
              setNoteError(null);
            }}
            error={noteError}
            multiline
            maxLength={500}
          />
          <Button label="Reopen report" onPress={reopen} loading={saving} />
          <Button label="Cancel" variant="secondary" onPress={() => setReopening(false)} disabled={saving} />
        </View>
      ) : (
        <Button label="The problem is back" variant="secondary" onPress={() => setReopening(true)} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { borderColor: colors.accent },
  buttons: { gap: spacing.sm },
});
