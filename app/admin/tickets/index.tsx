import { AllTicketsScreen } from '@/components/screens/AllTicketsScreen';

export default function AdminTicketsScreen() {
  return <AllTicketsScreen basePath="/admin/tickets" notificationsHref="/admin/notifications" />;
}
