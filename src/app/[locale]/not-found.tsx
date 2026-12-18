import { CompassIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Logo } from '@/components/layout/logo';
import { EmptyState } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations('common');
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-8 px-4 py-16">
      <Link href="/" className="self-center">
        <Logo />
      </Link>
      <EmptyState
        icon={CompassIcon}
        title={t('notFoundTitle')}
        body={t('notFoundBody')}
        action={
          <Button asChild>
            <Link href="/">{t('goHome')}</Link>
          </Button>
        }
      />
    </main>
  );
}
