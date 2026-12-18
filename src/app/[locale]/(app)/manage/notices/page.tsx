import { navTitle } from '@/i18n/metadata';
import { ManageNoticesView } from '@/components/views/notices';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage/notices'>) =>
  navTitle(params, 'notices');

export default function Page() {
  return <ManageNoticesView />;
}
