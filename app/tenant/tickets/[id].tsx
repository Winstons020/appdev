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
import { formatDateTime } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import { getTicket, getTicketHistory, sendTenantMessage, updateTicket, type TicketWithPeople } from '@/lib/tickets';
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
          <ConfirmPanel key={ticket.status} ticket={ticket} onDone={reload} />
          {ticket.status === 'pending' ? <CancelPanel ticket={ticket} onDone={reload} /> : null}
          <TicketInfo ticket={ticket} viewerRole="tenant" />
          <TicketUpdates history={data.history} viewerRole="tenant" />
          {!['closed','cancelled'].includes(ticket.status) ? <MessagePanel reportId={ticket.report_id} onDone={reload} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

// After the technician marks a job as completed, the store confirms the fix or reopens it.
function ConfirmPanel({ ticket, onDone }: { ticket: TicketWithPeople; onDone: () => void }) {
  const [mode, setMode] = useState<'ask' | 'reopen'>('ask');
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<'closed' | 'reopened' | null>(null);

  if (ticket.status === 'closed') {
    return (
      <Card>
        <AppText variant="label">
          You confirmed this fix{ticket.closed_at ? ` on ${formatDateTime(ticket.closed_at)}` : ''}.
        </AppText>
        <AppText variant="caption">If the problem comes back, please send a new report.</AppText>
      </Card>
    );
  }
  if (ticket.status === 'reopened') {
    return (
      <Card>
        <AppText variant="label">You reopened this report.</AppText>
        <AppText variant="caption">Tenant Relations will send a technician again.</AppText>
      </Card>
    );
  }
  if (ticket.status !== 'completed') return null;

  const save = async (status: 'closed' | 'reopened') => {
    if (status === 'reopened' && note.trim().length < 3) {
      setNoteError('Tell us what is still wrong.');
      return;
    }
    setNoteError(null);
    setError(null);
    setSaving(status);
    try {
      await updateTicket({ reportId: ticket.report_id, expectedUpdatedAt: ticket.updated_at, status, note: status === 'reopened' ? note : undefined });
      onDone();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card style={styles.panel}>
      <AppText variant="bodyStrong">Is the problem fixed?</AppText>
      <AppText variant="caption">
        {ticket.handler?.full_name ?? 'The technician'} marked this as fixed. Please check it and let us know.
      </AppText>
      {error ? <ErrorMessage message={error} /> : null}

      {mode === 'ask' ? (
        <View style={styles.buttons}>
          <Button
            label="Confirm fix"
            onPress={() => save('closed')}
            loading={saving === 'closed'}
            disabled={saving !== null}
          />
          <Button label="Reopen" variant="secondary" onPress={() => setMode('reopen')} disabled={saving !== null} />
        </View>
      ) : (
        <View style={styles.buttons}>
          <TextField
            label="What is still wrong?"
            placeholder="For example: the AC is warm again after one hour."
            value={note}
            onChangeText={setNote}
            error={noteError}
            multiline
            maxLength={500}
          />
          <Button label="Reopen report" onPress={() => save('reopened')} loading={saving === 'reopened'} />
          <Button label="Cancel" variant="secondary" onPress={() => setMode('ask')} disabled={saving !== null} />
        </View>
      )}
    </Card>
  );
}

function CancelPanel({ ticket, onDone }: { ticket: TicketWithPeople; onDone: () => void }) {
  const [open,setOpen] = useState(false);
  const [note,setNote] = useState('');
  const [error,setError] = useState<string | null>(null);
  const [saving,setSaving] = useState(false);
  const cancel = async () => {
    if (saving) return;
    if (note.trim().length < 3) { setError('Explain why the report is no longer needed.'); return; }
    setSaving(true); setError(null);
    try { await updateTicket({ reportId: ticket.report_id, expectedUpdatedAt: ticket.updated_at, status: 'cancelled', note }); onDone(); }
    catch(err) { setError(friendlyError(err)); } finally { setSaving(false); }
  };
  return <Card style={styles.buttons}>
    {!open ? <Button label="Cancel this report" variant="secondary" onPress={() => setOpen(true)} /> : <>
      <AppText variant="caption">Cancellation keeps the report history. This action cannot be undone.</AppText>
      <TextField label="Cancellation reason" value={note} onChangeText={setNote} multiline maxLength={500} />
      {error ? <ErrorMessage message={error} /> : null}
      <Button label="Confirm cancellation" onPress={cancel} loading={saving} />
      <Button label="Keep report" variant="secondary" onPress={() => setOpen(false)} disabled={saving} />
    </>}
  </Card>;
}

function MessagePanel({ reportId, onDone }: { reportId: number; onDone: () => void }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const send = async () => {
    if (saving) return;
    setError(null);
    if (message.trim().length < 3) {
      setError('Write at least 3 characters.');
      return;
    }
    setSaving(true);
    try {
      await sendTenantMessage(reportId, message);
      setMessage('');
      onDone();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card style={styles.buttons}>
      <AppText variant="bodyStrong">Message Tenant Relations</AppText>
      <TextField label="Your message" value={message} onChangeText={setMessage} multiline maxLength={500}
        placeholder="Ask for an update or share additional details." />
      {error ? <ErrorMessage message={error} /> : null}
      <Button label="Send message" onPress={send} loading={saving} />
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { borderColor: colors.accent },
  buttons: { gap: spacing.sm },
});
