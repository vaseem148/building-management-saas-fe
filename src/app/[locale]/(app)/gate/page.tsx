import { navTitle } from '@/i18n/metadata';
import { GateView } from '@/components/views/gate';

export const generateMetadata = ({ params }: PageProps<'/[locale]/gate'>) =>
  navTitle(params, 'gate');

export default function Page() {
  return <GateView />;
}
