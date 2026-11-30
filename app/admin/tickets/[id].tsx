import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LoadState } from '@/components/LoadState';
import { RadioList } from '@/components/RadioList';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { TicketInfo, TicketSummary, TicketUpdates } from '@/components/ticket/TicketDetails';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { useRealtime } from '@/lib/realtime';
import { DAYS_FIXED_TO_COMPLETE, nextStatuses, statusLabel, statusTone } from '@/lib/ticket-status';
import {
  getTicket,
  getTicketHistory,
  listTechnicians,
  PRIORITIES,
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
                Saved. The store has been notified.
              </AppText>
            ) : null}
            <UpdateForm
              key={`${ticket.status}-${ticket.handled_by}`}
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
  const [status, setStatus] = useState<TicketStatus>(options[1] ?? ticket.status);
  const [technicianId, setTechnicianId] = useState<string | null>(ticket.handled_by);
  const [priority, setPriority] = useState<Priority | null>(ticket.priority);
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ technician?: string; priority?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Any edit hides the "Saved" message from the last save.
  const edit =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      onEdit();
      setFieldErrors({});
      setter(value);
    };

  // Approving means: the report is real, the priority is right, and a technician is chosen.
  // Priority and technician can still be changed while the job is not fixed yet.
  const open = ticket.status !== 'fixed' && ticket.status !== 'complete';
  const canChooseTechnician = status === 'approved' || status === 'ongoing';

  const handleSave = async () => {
    setFormError(null);
    const technicianChanged = canChooseTechnician && technicianId !== ticket.handled_by;
    const priorityChanged = open && priority !== ticket.priority;

    if (status === 'approved') {
      const errors = {
        priority: priority ? undefined : 'Set the priority.',
        technician: technicianId ? undefined : 'Choose who will fix this.',
      };
      setFieldErrors(errors);
      if (errors.priority || errors.technician) {
        setFormError('To approve, set the priority and choose a technician.');
        return;
      }
    }
    if (status === ticket.status && !technicianChanged && !priorityChanged && !note.trim()) {
      setFormError('Change the status, priority or technician, or write a message first.');
      return;
    }

    setSaving(true);
    try {
      await updateTicket({
        reportId: ticket.report_id,
        status,
        technicianId: technicianChanged ? technicianId : null,
        priority: priorityChanged ? priority : null,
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
      {open ? (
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
      ) : (
        <AppText variant="caption">
          {ticket.status === 'fixed'
            ? `Fixed. It becomes complete by itself after ${DAYS_FIXED_TO_COMPLETE} days unless the store says the problem is back. You can still send the store a message.`
            : 'Complete. Nothing more to do.'}
        </AppText>
      )}

      {open ? (
        <View style={styles.field}>
          <SegmentedControl label="Priority" options={PRIORITIES} value={priority} onChange={edit(setPriority)} />
          <AppText variant="caption">
            {ticket.suggested_deadline
              ? `The store would like it fixed by ${formatDate(ticket.suggested_deadline)}.`
              : 'The store did not give a date.'}{' '}
            High = 4 hours, Medium = 24 hours, Low = 72 hours from when it was sent.
          </AppText>
          {fieldErrors.priority ? (
            <AppText variant="caption" color={colors.danger} accessibilityRole="alert">
              {fieldErrors.priority}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {canChooseTechnician ? (
        <SelectField
          label="Assign to"
          placeholder="Choose a technician"
          value={technicianId}
          onChange={edit(setTechnicianId)}
          error={fieldErrors.technician}
          options={technicians.map((t) => ({ value: t.user_id, label: `${t.full_name} (${t.department ?? 'Staff'})` }))}
        />
      ) : null}

      <TextField
        label="Message to the store"
        placeholder="For example: Technician is coming in 30 minutes. Please keep the area clear."
        value={note}
        onChangeText={edit(setNote)}
        multiline
        maxLength={500}
      />

      {formError ? <ErrorMessage message={formError} /> : null}
      <Button label="Save and notify the store" onPress={handleSave} loading={saving} />
    </Card>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  stack: { gap: spacing.lg },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  column: { flex: 1 },
  form: { gap: spacing.lg },
});
