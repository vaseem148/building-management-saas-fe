import { navTitle } from '@/i18n/metadata';
import { ResidentNoticesView } from '@/components/views/notices';

export const generateMetadata = ({ params }: PageProps<'/[locale]/home/notices'>) =>
  navTitle(params, 'notices');

export default function Page() {
  return <ResidentNoticesView />;
}
