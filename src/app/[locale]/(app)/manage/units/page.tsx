import { navTitle } from '@/i18n/metadata';
import { UnitsView } from '@/components/views/units';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage/units'>) =>
  navTitle(params, 'units');

export default function Page() {
  return <UnitsView />;
}
