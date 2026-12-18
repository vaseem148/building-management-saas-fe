import { navTitle } from '@/i18n/metadata';
import { BillingView } from '@/components/views/billing';

export const generateMetadata = ({ params }: PageProps<'/[locale]/manage/billing'>) =>
  navTitle(params, 'billing');

export default function Page() {
  return <BillingView />;
}
