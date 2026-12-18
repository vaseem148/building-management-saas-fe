import { CalendarClockIcon, QrCodeIcon, ShieldAlertIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import QRCode from 'qrcode';
import { LocaleSwitcher } from '@/components/layout/controls';
import { Logo } from '@/components/layout/logo';
import { EmptyState } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { resolveLocale } from '@/i18n/params';
import type { PublicPass } from '@/lib/api/types';
import { API_URL } from '@/lib/config';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { robots: { index: false, follow: false } };

async function fetchPass(slug: string): Promise<PublicPass | null> {
  const res = await fetch(`${API_URL}/api/public/passes/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  }).catch(() => null);
  return res?.ok ? ((await res.json()) as PublicPass) : null;
}

/** What a visitor opens from WhatsApp: the QR code and short code to show at the gate. */
export default async function PublicPassPage({ params }: PageProps<'/[locale]/p/[slug]'>) {
  const locale = await resolveLocale(params);
  const { slug } = await params;
  const t = await getTranslations('publicPass');
  const tp = await getTranslations('purpose');
  const ts = await getTranslations('passStatus');
  const pass = await fetchPass(slug);
  const ar = locale === 'ar';

  const svg = pass
    ? await QRCode.toString(pass.token, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0f172a', light: '#ffffff' },
      })
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-grid">
      <header className="mx-auto flex h-16 w-full max-w-md items-center justify-between px-4">
        <Logo />
        <LocaleSwitcher />
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10">
        {!pass || !svg ? (
          <EmptyState icon={ShieldAlertIcon} title={t('notFound')} className="bg-card" />
        ) : (
          <article className="overflow-hidden rounded-3xl border bg-card shadow-xl shadow-slate-900/10">
            <div className="relative h-36 bg-slate-900">
              {pass.towerImageUrl ? (
                <Image
                  src={pass.towerImageUrl}
                  alt=""
                  fill
                  priority
                  sizes="28rem"
                  className="object-cover opacity-70"
                />
              ) : null}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 to-transparent" />
              <div className="absolute inset-x-5 bottom-4 text-white">
                <p className="text-xs tracking-wide text-white/75 uppercase">{t('title')}</p>
                <p className="font-display text-xl font-semibold">
                  {ar ? pass.towerNameAr : pass.towerName}
                </p>
                <p className="text-sm text-white/80">{ar ? pass.communityAr : pass.community}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-5 p-6">
              <div>
                <p className="font-display text-2xl font-semibold">{pass.visitorName}</p>
                <p className="text-sm text-muted-foreground">
                  {t('host', { name: pass.hostFirstName })} · {t('unit', { unit: pass.unitMasked })}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="primary">{tp(pass.purpose)}</Badge>
                  <Badge>{pass.entryType === 'multi' ? t('multi') : t('single')}</Badge>
                </div>
              </div>
              {pass.status === 'active' ? (
                <div className="flex flex-col items-center gap-3">
                  <p className="inline-flex items-center gap-2 text-sm font-medium">
                    <QrCodeIcon className="size-4 text-primary" aria-hidden />
                    {t('show')}
                  </p>
                  <div
                    role="img"
                    aria-label={t('title')}
                    className="size-64 rounded-2xl border bg-white p-3 shadow-sm [&>svg]:size-full"
                    dangerouslySetInnerHTML={{ __html: svg }}
                  />
                  <p className="text-xs text-muted-foreground">{t('code')}</p>
                  <p className="font-mono text-3xl font-semibold tracking-[0.2em]" dir="ltr">
                    {pass.code}
                  </p>
                </div>
              ) : (
                <EmptyState
                  icon={ShieldAlertIcon}
                  title={t('inactive', { status: ts(pass.status) })}
                />
              )}
              <p className="flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-sm">
                <CalendarClockIcon
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                {t('valid', {
                  from: formatDateTime(pass.validFrom, locale),
                  until: formatDateTime(pass.validUntil, locale),
                })}
              </p>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
