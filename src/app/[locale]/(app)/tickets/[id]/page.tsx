import { navTitle } from '@/i18n/metadata';
import { TicketDetailView } from '@/components/views/ticket-detail';

export const generateMetadata = ({ params }: PageProps<'/[locale]/tickets/[id]'>) =>
  navTitle(params, 'tickets');

export default async function Page({ params }: PageProps<'/[locale]/tickets/[id]'>) {
  const { id } = await params;
  return <TicketDetailView id={id} />;
}
