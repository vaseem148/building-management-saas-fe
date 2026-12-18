'use client';

import {
  ArrowRightIcon,
  Building2Icon,
  GlobeIcon,
  HomeIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  type LucideIcon,
  ScanLineIcon,
  ShieldCheckIcon,
  WrenchIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth/auth-provider';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/config';
import { homeFor } from '@/lib/roles';
import { cn } from '@/lib/utils';

const ICONS: Record<(typeof DEMO_ACCOUNTS)[number]['key'], LucideIcon> = {
  manager: LayoutDashboardIcon,
  resident: HomeIcon,
  tech: WrenchIcon,
  guard: ScanLineIcon,
  admin: Building2Icon,
  superadmin: GlobeIcon,
  resident2: ShieldCheckIcon,
};

/** One-click sign-in for each demo role. */
export function DemoLogin({ compact = false }: { compact?: boolean }) {
  const t = useTranslations('demo');
  const tl = useTranslations('login');
  const { login } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  async function signIn(key: string, email: string) {
    setPending(key);
    try {
      const user = await login(email, DEMO_PASSWORD);
      router.push(homeFor(user.role));
    } catch {
      toast.error(tl('failed'));
      setPending(null);
    }
  }

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3',
        compact ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3',
      )}
    >
      {DEMO_ACCOUNTS.map(({ key, email }) => {
        const Icon = ICONS[key];
        return (
          <button
            key={key}
            type="button"
            disabled={pending !== null}
            onClick={() => void signIn(key, email)}
            className={cn(
              'group flex cursor-pointer items-center gap-3 rounded-xl border bg-card text-start shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-wait disabled:opacity-70',
              compact ? 'p-3' : 'p-4',
            )}
          >
            <span className="grid size-10 shrink-0 grid-cols-1 place-items-center rounded-lg bg-primary/10 text-primary">
              {pending === key ? (
                <Loader2Icon className="size-5 animate-spin" aria-hidden />
              ) : (
                <Icon className="size-5" aria-hidden />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{t(`${key}.title`)}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {compact ? email : t(`${key}.body`)}
              </span>
            </span>
            <ArrowRightIcon
              className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              aria-hidden
            />
          </button>
        );
      })}
    </div>
  );
}
