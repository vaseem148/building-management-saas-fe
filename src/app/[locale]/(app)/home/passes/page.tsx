import { navTitle } from '@/i18n/metadata';
import { PassesView } from '@/components/views/passes';

export const generateMetadata = ({ params }: PageProps<'/[locale]/home/passes'>) =>
  navTitle(params, 'passes');

export default function Page() {
  return <PassesView />;
}
