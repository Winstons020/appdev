import { useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { ErrorMessage } from '@/components/ErrorMessage';
import { LoadState } from '@/components/LoadState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TicketInfo, TicketSummary, TicketUpdates } from '@/components/ticket/TicketDetails';
import { useRealtime } from '@/lib/realtime';
import { getTicket, getTicketHistory } from '@/lib/tickets';
import { useLoader } from '@/lib/use-loader';

// Management can read every report but cannot change anything.
export default function ManagementTicketScreen() {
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
      <ScreenHeader title={ticket ? `Report #${ticket.ticket_number}` : 'Report'} backTo="/management/tickets" />
      <LoadState loading={loading} error={error} onRetry={reload} />
      {data && !ticket ? <ErrorMessage message="This report does not exist." /> : null}
      {ticket && data ? (
        <>
          <TicketSummary ticket={ticket} viewerRole="management" />
          <AppText variant="caption">View only. Tenant Relations handles changes to reports.</AppText>
          <TicketInfo ticket={ticket} viewerRole="management" />
          <TicketUpdates history={data.history} viewerRole="management" />
        </>
      ) : null}
    </Screen>
  );
}
