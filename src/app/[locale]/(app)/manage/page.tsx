import { navTitle } from '@/i18n/metadata';
import { ManagerDashboardView } from '@/components/views/manager-dashboard';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage'>) =>
  navTitle(params, 'dashboard');

export default function Page() {
  return <ManagerDashboardView />;
}
