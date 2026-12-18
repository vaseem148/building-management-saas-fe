import { navTitle } from '@/i18n/metadata';
import { TicketsTableView } from '@/components/views/tickets-table';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage/tickets'>) =>
  navTitle(params, 'tickets');

export default function Page() {
  return <TicketsTableView />;
}
