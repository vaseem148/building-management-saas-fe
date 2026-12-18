import { InviteView } from '@/components/views/invite';

export default async function Page({ params }: PageProps<'/[locale]/invite/[token]'>) {
  const { token } = await params;
  return <InviteView token={token} />;
}
