import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { PhotoPicker } from '@/components/PhotoPicker';
import type { PickedPhoto } from '@/lib/photo';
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
import { nextStatuses } from '@/lib/ticket-status';
import { completeWithEvidence, getTicket, getTicketHistory, updateTicket, type TicketWithPeople } from '@/lib/tickets';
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

const actionLabel = { in_progress: 'Start work', completed: 'Mark as completed' } as const;

function JobActions({ ticket, onSaved }: { ticket: TicketWithPeople; onSaved: () => void }) {
  const next = nextStatuses(ticket.status, 'technician')[0] as 'in_progress' | 'completed' | undefined;
  const [photo,setPhoto] = useState<PickedPhoto | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!next) {
    const message =
      ticket.status === 'reopened'
        ? 'The store reopened this job. Tenant Relations will assign it again.'
        : ticket.status === 'completed'
          ? 'Done. Waiting for the store to confirm the fix.'
          : ticket.status === 'cancelled' ? 'This job was cancelled.' : 'The store confirmed the fix. Nothing more to do.';
    return (
      <Card>
        <AppText variant="label">{message}</AppText>
      </Card>
    );
  }

  const save = async (delay = false) => {
    if (saving) return;
    setError(null);
    if ((delay || next === 'completed' || ticket.status === 'on_hold') && note.trim().length < 3) {
      setError(delay ? 'Explain the delay and expected next step.' : ticket.status === 'on_hold' ? 'Explain why work can resume.' : 'Describe the repair before completing this job.');
      return;
    }
    setSaving(true);
    try {
      if (!delay && next === 'completed' && photo) await completeWithEvidence(ticket.report_id,ticket.updated_at,note,photo.base64);
      else await updateTicket({ reportId: ticket.report_id, expectedUpdatedAt: ticket.updated_at, status: delay ? 'on_hold' : next, note: delay ? 'Delay: ' + note.trim().slice(0, 493) : note });
      setNote('');
      onSaved();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.panel}>
      <TextField
        label={ticket.status === 'on_hold' ? 'Reason for resuming (required)' : next === 'completed' ? 'Repair details (required)' : 'Note for the store (optional)'}
        placeholder={
          next === 'in_progress' ? 'For example: On my way, about 15 minutes.' : 'For example: Replaced the filter.'
        }
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
      />
      {next === 'completed' ? <><AppText variant="caption">Optional repair evidence. Avoid photographing people or confidential information.</AppText><PhotoPicker value={photo} onChange={setPhoto} /></> : null}
      {error ? <ErrorMessage message={error} /> : null}
      <Button label={ticket.status === 'on_hold' ? 'Resume work' : actionLabel[next]} onPress={() => save()} loading={saving} />
      {ticket.status !== 'on_hold' ? <Button label="Put on hold / report delay" variant="secondary" onPress={() => save(true)} disabled={saving} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { borderColor: colors.accent },
});
