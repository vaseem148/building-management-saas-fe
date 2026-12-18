import { navTitle } from '@/i18n/metadata';
import { ResidentHomeView } from '@/components/views/resident-home';

export const generateMetadata = ({ params }: PageProps<'/[locale]/home'>) =>
  navTitle(params, 'home');

export default function Page() {
  return <ResidentHomeView />;
}
