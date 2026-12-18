import { navTitle } from '@/i18n/metadata';
import { TechnicianView } from '@/components/views/tech';

export const generateMetadata = ({ params }: PageProps<'/[locale]/tech'>) =>
  navTitle(params, 'jobs');

export default function Page() {
  return <TechnicianView />;
}
