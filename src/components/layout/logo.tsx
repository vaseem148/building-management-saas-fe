import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

/** Three towers of different heights: the Binaya mark. */
export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  const t = useTranslations('common');
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-display font-semibold', className)}>
      <span className="grid size-8 grid-cols-1 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm shadow-primary/30">
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
          <rect x="3" y="9" width="5" height="12" rx="1.2" opacity="0.75" />
          <rect x="9.5" y="3" width="5" height="18" rx="1.2" />
          <rect x="16" y="12" width="5" height="9" rx="1.2" opacity="0.75" />
        </svg>
      </span>
      {withText ? <span className="text-lg tracking-tight">{t('appName')}</span> : null}
    </span>
  );
}
