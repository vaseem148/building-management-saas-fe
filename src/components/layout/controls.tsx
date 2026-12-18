'use client';

import { LanguagesIcon, MoonIcon, SunIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useRealtime } from '@/lib/realtime';
import { cn } from '@/lib/utils';

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const next = locale === 'ar' ? 'en' : 'ar';
  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      lang={next}
      onClick={() => router.replace(`${pathname}${window.location.search}`, { locale: next })}
    >
      <LanguagesIcon aria-hidden />
      {t('language')}
    </Button>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations('common');
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={t('theme')}
      title={t('theme')}
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      <SunIcon className="dark:hidden" aria-hidden />
      <MoonIcon className="hidden dark:block" aria-hidden />
    </Button>
  );
}

export function LiveIndicator({ className }: { className?: string }) {
  const t = useTranslations('live');
  const { status } = useRealtime();
  const color =
    status === 'live' ? 'bg-success' : status === 'connecting' ? 'bg-warning' : 'bg-slate-400';
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground',
        className,
      )}
    >
      <span className="relative flex size-2" aria-hidden>
        {status === 'live' ? (
          <span
            className={cn(
              'absolute inline-flex size-full animate-ping rounded-full opacity-60',
              color,
            )}
          />
        ) : null}
        <span className={cn('relative inline-flex size-2 rounded-full', color)} />
      </span>
      {t(status)}
    </span>
  );
}
