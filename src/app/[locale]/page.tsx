import {
  ActivityIcon,
  ArrowRightIcon,
  BotIcon,
  CopyIcon,
  DatabaseZapIcon,
  GitBranchIcon,
  ScanLineIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TimerIcon,
  TrendingUpIcon,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { DemoLogin } from '@/components/auth/demo-login';
import { LocaleSwitcher, ThemeToggle } from '@/components/layout/controls';
import { Logo } from '@/components/layout/logo';
import { Reveal } from '@/components/motion';
import { CategoryLabel, PriorityBadge, StatusBadge } from '@/components/tickets/chips';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { resolveLocale } from '@/i18n/params';

const WEB_REPO = 'https://github.com/vaseem148/building-management-saas-fe';
const API_REPO = 'https://github.com/vaseem148/building-management-saas-be';

export default async function LandingPage({ params }: PageProps<'/[locale]'>) {
  await resolveLocale(params);
  const t = await getTranslations('landing');
  const tl = await getTranslations('live');
  const tk = await getTranslations('dashboard.kpi');

  const features = [
    { key: 'triage', icon: BotIcon },
    { key: 'duplicates', icon: CopyIcon },
    { key: 'sla', icon: TimerIcon },
    { key: 'predict', icon: TrendingUpIcon },
    { key: 'gate', icon: ScanLineIcon },
    { key: 'tenancy', icon: DatabaseZapIcon },
  ] as const;

  const stats = [
    { value: '5', label: t('stats.towers') },
    { value: '692', label: t('stats.units') },
    { value: '4,000+', label: t('stats.tickets') },
    { value: '2', label: t('stats.languages') },
  ];

  return (
    <div className="min-h-dvh bg-grid">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
          <Button asChild size="sm" variant="outline" className="ms-1">
            <Link href="/login">{t('ctaLogin')}</Link>
          </Button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pt-12 pb-16 lg:grid-cols-[1.1fr_1fr] lg:pt-20">
          <div>
            <Badge tone="primary" className="mb-5">
              <SparklesIcon className="size-3" aria-hidden />
              {t('badge')}
            </Badge>
            <h1 className="font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem] lg:leading-[1.05]">
              {t('title')}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
              {t('subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href="#demo">
                  {t('ctaDemo')}
                  <ArrowRightIcon className="rtl:rotate-180" aria-hidden />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">{t('ctaLogin')}</Link>
              </Button>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-4 gap-4">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                  <dd className="tabular font-display text-2xl font-semibold">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <Reveal delay={0.1} className="relative">
            <div
              className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary/15 blur-3xl"
              aria-hidden
            />
            <div className="rounded-2xl border bg-card/95 p-4 shadow-2xl shadow-slate-900/10 backdrop-blur">
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2.5">
                  <Logo withText={false} />
                  <div>
                    <p className="text-sm font-semibold">{t('preview.tower')}</p>
                    <p className="text-xs text-muted-foreground">{t('preview.community')}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                  <ActivityIcon className="size-3.5" aria-hidden />
                  {tl('live')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 py-3">
                {[
                  { label: tk('open'), value: '13' },
                  { label: tk('compliance'), value: '94%' },
                  { label: tk('onPremises'), value: '18' },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-lg bg-muted/60 p-2.5">
                    <p className="truncate text-[11px] text-muted-foreground">{kpi.label}</p>
                    <p className="tabular font-display text-lg font-semibold">{kpi.value}</p>
                  </div>
                ))}
              </div>
              <ul className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      n: 5198,
                      key: 't1',
                      category: 'lift',
                      priority: 'emergency',
                      status: 'in_progress',
                    },
                    {
                      n: 5197,
                      key: 't2',
                      category: 'ac_hvac',
                      priority: 'high',
                      status: 'assigned',
                    },
                    {
                      n: 5194,
                      key: 't3',
                      category: 'plumbing',
                      priority: 'normal',
                      status: 'open',
                    },
                  ] as const
                ).map((row) => (
                  <li key={row.n} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium">
                        <span className="tabular text-muted-foreground">#{row.n} </span>
                        {t(`preview.${row.key}`)}
                      </p>
                      <PriorityBadge priority={row.priority} />
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <CategoryLabel category={row.category} className="text-muted-foreground" />
                      <StatusBadge status={row.status} />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-xs font-medium text-success">
                <ShieldCheckIcon className="size-4" aria-hidden />
                {t('preview.gate')}
              </div>
            </div>
            <div className="absolute -start-4 -bottom-6 hidden rotate-[-2deg] items-center gap-2 rounded-xl border bg-card px-3 py-2 text-xs shadow-lg sm:flex">
              <CopyIcon className="size-4 text-primary" aria-hidden />
              <span className="font-medium">{t('preview.duplicate')}</span>
              <Badge tone="primary">82%</Badge>
            </div>
          </Reveal>
        </section>

        <section id="demo" className="scroll-mt-8 border-y bg-card/50 py-16">
          <div className="mx-auto max-w-6xl px-4">
            <Reveal>
              <h2 className="font-display text-3xl font-semibold tracking-tight">
                {t('demoTitle')}
              </h2>
              <p className="mt-2 max-w-2xl text-muted-foreground">{t('demoSubtitle')}</p>
            </Reveal>
            <div className="mt-8">
              <DemoLogin />
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20">
          <h2 className="font-display text-3xl font-semibold tracking-tight">
            {t('featuresTitle')}
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ key, icon: Icon }, index) => (
              <Reveal key={key} delay={index * 0.05}>
                <div className="h-full rounded-2xl border bg-card p-6 shadow-xs">
                  <span className="grid size-10 grid-cols-1 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold">{t(`features.${key}.title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {t(`features.${key}.body`)}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground">
          <p>{t('footer')}</p>
          <div className="flex items-center gap-4">
            <a className="inline-flex items-center gap-1.5 hover:text-foreground" href={WEB_REPO}>
              <GitBranchIcon className="size-4" aria-hidden />
              {t('github')} (web)
            </a>
            <a className="inline-flex items-center gap-1.5 hover:text-foreground" href={API_REPO}>
              <GitBranchIcon className="size-4" aria-hidden />
              {t('github')} (API)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
