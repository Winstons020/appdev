import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LoadState } from '@/components/LoadState';
import { RadioList } from '@/components/RadioList';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { TicketInfo, TicketSummary, TicketUpdates } from '@/components/ticket/TicketDetails';
import { friendlyError } from '@/lib/errors';
import { useRealtime } from '@/lib/realtime';
import { nextStatuses, statusLabel, statusTone } from '@/lib/ticket-status';
import {
  getTicket,
  getTicketHistory,
  listTechnicians,
  updateTicket,
  type Technician,
  type TicketWithPeople,
} from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';
import { colors, layout, spacing } from '@/theme';
import type { Priority, TicketStatus } from '@/types/database';

export default function UpdateTicketScreen() {
  const reportId = Number(useLocalSearchParams<{ id: string }>().id);
  const { width } = useWindowDimensions();
  const { data, error, loading, reload } = useLoader(
    () =>
      Promise.all([getTicket(reportId), getTicketHistory(reportId), listTechnicians()]).then(
        ([ticket, history, technicians]) => ({
          ticket,
          history,
          technicians,
        }),
      ),
    [reportId],
  );
  useRealtime(['maintenance_reports', 'report_updates'], reload, `report_id=eq.${reportId}`);

  // Lives here, not in the form: the form starts fresh after every save.
  const [justSaved, setJustSaved] = useState(false);
  const ticket = data?.ticket;
  const twoColumns = width >= layout.desktopBreakpoint;

  return (
    <Screen>
      <ScreenHeader title={ticket ? `Update #${ticket.ticket_number}` : 'Update report'} backTo="/admin/tickets" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && !ticket ? <ErrorMessage message="This report does not exist." /> : null}

      {ticket && data ? (
        <View style={twoColumns ? styles.columns : styles.stack}>
          <View style={[styles.stack, twoColumns && styles.column]}>
            <TicketSummary ticket={ticket} viewerRole="admin" />
            <TicketInfo ticket={ticket} viewerRole="admin" />
            {twoColumns ? <TicketUpdates history={data.history} viewerRole="admin" /> : null}
          </View>
          <View style={[styles.stack, twoColumns && styles.column]}>
            {justSaved ? (
              <AppText variant="label" color={colors.accent} accessibilityRole="alert">
                Changes saved.
              </AppText>
            ) : null}
            <UpdateForm
              key={ticket.report_id}
              ticket={ticket}
              technicians={data.technicians}
              onEdit={() => setJustSaved(false)}
              onSaved={() => {
                setJustSaved(true);
                reload();
              }}
            />
            {twoColumns ? null : <TicketUpdates history={data.history} viewerRole="admin" />}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function UpdateForm({
  ticket,
  technicians,
  onEdit,
  onSaved,
}: {
  ticket: TicketWithPeople;
  technicians: Technician[];
  onEdit: () => void;
  onSaved: () => void;
}) {
  const options = [ticket.status, ...nextStatuses(ticket.status, 'admin')];
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(ticket.updated_at);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [technicianId, setTechnicianId] = useState<string | null>(ticket.handled_by);
  const [priority, setPriority] = useState<Priority>(ticket.priority);
  const [note, setNote] = useState('');
  const [technicianError, setTechnicianError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Any edit hides the "Saved" message from the last save.
  const edit =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      onEdit();
      setter(value);
    };

  // A technician is chosen when assigning, and can be changed while the job is open.
  const canChooseTechnician = status === 'assigned' || status === 'in_progress' || status === 'on_hold';
  const finished = ticket.status === 'completed' || ticket.status === 'closed' || ticket.status === 'cancelled';

  const handleSave = async () => {
    if (saving) return;
    if (ticket.updated_at !== expectedUpdatedAt) {
      setFormError('This report changed. Review the latest status and choose Review latest details before saving.');
      return;
    }
    setFormError(null);
    setTechnicianError(null);
    const technicianChanged = canChooseTechnician && technicianId !== ticket.handled_by;

    if (canChooseTechnician && !technicianId) {
      setTechnicianError('Choose who will fix this.');
      return;
    }
    if ((priority !== ticket.priority || ['cancelled','on_hold'].includes(status) && status !== ticket.status || ticket.status === 'on_hold' && status !== ticket.status) && note.trim().length < 3) {
      setFormError('Explain the priority change, cancellation, hold or resumption.');
      return;
    }
    if (status === ticket.status && !technicianChanged && priority === ticket.priority && !note.trim()) {
      setFormError('Change the status, choose a technician or write a message first.');
      return;
    }

    setSaving(true);
    try {
      await updateTicket({
        reportId: ticket.report_id,
        expectedUpdatedAt,
        priority,
        status,
        technicianId: technicianChanged ? technicianId : null,
        note,
      });
      setNote('');
      onSaved();
    } catch (error) {
      setFormError(friendlyError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.form}>
      {finished ? (
        <AppText variant="caption">
          {ticket.status === 'completed'
            ? 'Waiting for the store to confirm the fix or reopen it. You can still send them a message.'
            : ticket.status === 'cancelled' ? 'This report was cancelled.' : 'The store confirmed this fix. The report is closed.'}
        </AppText>
      ) : (
        <RadioList
          label="Change status"
          value={status}
          onChange={edit(setStatus)}
          options={options.map((value) => ({
            value,
            label: value === ticket.status ? `${statusLabel[value]} (now)` : statusLabel[value],
            tone: statusTone[value],
          }))}
        />
      )}

      {canChooseTechnician ? (
        <SelectField
          label="Assign to"
          placeholder="Choose a technician"
          value={technicianId}
          onChange={edit(setTechnicianId)}
          error={technicianError}
          options={technicians.map((t) => ({ value: t.user_id, label: `${t.full_name} · ${t.activeJobs} active jobs (${t.department ?? 'Staff'})` }))}
        />
      ) : null}

      {!finished ? <RadioList label="Priority (explain changes below)" value={priority} onChange={edit(setPriority)}
        options={(['Low','Medium','High'] as Priority[]).map(value => ({value,label:value,tone: value === 'High' ? 'red' : 'blue'}))} /> : null}
      {finished && ticket.status !== 'completed' ? <AppText variant="caption">No further repair action is needed.</AppText> : null}
      <TextField
        label="Message to tenant"
        placeholder="For example: Technician is coming in 30 minutes. Please keep the area clear."
        value={note}
        onChangeText={edit(setNote)}
        multiline
        maxLength={500}
      />

      {ticket.updated_at !== expectedUpdatedAt ? (
        <Button label="Review latest details" variant="secondary" onPress={() => {
          setExpectedUpdatedAt(ticket.updated_at);
          setStatus(ticket.status);
          setPriority(ticket.priority);
          setTechnicianId(ticket.handled_by);
          setFormError(null);
        }} />
      ) : null}
      {formError ? <ErrorMessage message={formError} /> : null}
      <Button label="Save changes" onPress={handleSave} loading={saving} />
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  column: { flex: 1 },
  form: { gap: spacing.lg },
});
