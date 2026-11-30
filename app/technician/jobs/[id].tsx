import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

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
import { useRealtime } from '@/lib/realtime';
import { DAYS_FIXED_TO_COMPLETE, nextStatuses } from '@/lib/ticket-status';
import { getTicket, getTicketHistory, updateTicket, type TicketWithPeople } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { colors } from '@/theme';

export default function JobScreen() {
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
      <ScreenHeader title={ticket ? `Job #${ticket.ticket_number}` : 'Job'} backTo="/technician/jobs" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && !ticket ? <ErrorMessage message="This job is not assigned to you any more." /> : null}
      {ticket && data ? (
        <>
          <TicketSummary ticket={ticket} viewerRole="technician" />
          <JobActions key={ticket.status} ticket={ticket} onSaved={reload} />
          <TicketInfo ticket={ticket} viewerRole="technician" />
          <TicketUpdates history={data.history} viewerRole="technician" />
        </>
      ) : null}
    </Screen>
  );
}

const actionLabel = { ongoing: 'Start work', fixed: 'Mark as fixed' } as const;

function JobActions({ ticket, onSaved }: { ticket: TicketWithPeople; onSaved: () => void }) {
  const next = nextStatuses(ticket.status, 'technician')[0] as 'ongoing' | 'fixed' | undefined;
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!next) {
    const message =
      ticket.status === 'reopened'
        ? 'The store says the problem is back. Tenant Relations will check it and approve it again.'
        : ticket.status === 'fixed'
          ? `Fixed. It becomes complete after ${DAYS_FIXED_TO_COMPLETE} days unless the store says the problem is back.`
          : 'Complete. Nothing more to do.';
    return (
      <Card>
        <AppText variant="label">{message}</AppText>
      </Card>
    );
  }

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      await updateTicket({ reportId: ticket.report_id, status: next, note });
      onSaved();
    } catch (err) {
      setError(friendlyError(err));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.panel}>
      <TextField
        label="Note for the store (optional)"
        placeholder={
          next === 'ongoing' ? 'For example: On my way, about 15 minutes.' : 'For example: Replaced the filter.'
        }
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
      />
      {error ? <ErrorMessage message={error} /> : null}
      <Button label={actionLabel[next]} onPress={save} loading={saving} />
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { borderColor: colors.accent },
});
