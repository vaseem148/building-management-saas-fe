import { navTitle } from '@/i18n/metadata';
import { VisitorsView } from '@/components/views/visitors';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage/visitors'>) =>
  navTitle(params, 'visitors');

export default function Page() {
  return <VisitorsView />;
}
