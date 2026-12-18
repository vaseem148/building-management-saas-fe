import { navTitle } from '@/i18n/metadata';
import { ReportView } from '@/components/views/report';

export const generateMetadata = ({ params }: PageProps<'/[locale]/home/report'>) =>
  navTitle(params, 'report');

export default function Page() {
  return <ReportView />;
}
