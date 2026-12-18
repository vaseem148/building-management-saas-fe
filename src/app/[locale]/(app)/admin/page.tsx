import { navTitle } from '@/i18n/metadata';
import { AdminView } from '@/components/views/admin';

export const generateMetadata = ({ params }: PageProps<'/[locale]/admin'>) =>
  navTitle(params, 'organizations');

export default function Page() {
  return <AdminView />;
}
