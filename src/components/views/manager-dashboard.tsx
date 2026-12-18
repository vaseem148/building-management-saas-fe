'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertOctagonIcon,
  CheckCircle2Icon,
  ClockIcon,
  DoorOpenIcon,
  GaugeIcon,
  RepeatIcon,
  StarIcon,
  TicketIcon,
  TimerIcon,
  UsersIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisTick, ChartTooltip } from '@/components/charts/chart-tooltip';
import { EmptyState, LoadingBlock, PageHeader, QueryView, StatTile } from '@/components/states';
import { CATEGORIES, CategoryLabel, PriorityBadge, SlaBadge } from '@/components/tickets/chips';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import type { Category, Forecast, ManagerDashboard, TicketPage } from '@/lib/api/types';
import { formatDate, formatDayMonth, formatNumber } from '@/lib/format';
import { useNow } from '@/lib/hooks/use-now';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';
import { cn } from '@/lib/utils';

export function ManagerDashboardView() {
  const t = useTranslations('dashboard');
  const tc = useTranslations('common');
  const { towerId, towers, nameOf } = useTowerScope();
  const tower = towers.find((item) => item.id === towerId);
  const query = useQuery({
    queryKey: ['dashboard', 'manager', towerId],
    queryFn: () => api<ManagerDashboard>('/dashboard/manager', { query: { towerId } }),
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle', { scope: tower ? nameOf(tower) : tc('allTowers') })}
      />
      <QueryView query={query} loading={<DashboardSkeleton />}>
        {(data) => (
          <>
            <KpiGrid data={data} />
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <TrendCard trend={data.trend} className="xl:col-span-2" />
              <CategoryCard rows={data.byCategory} />
            </div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <AttentionCard towerId={towerId} className="xl:col-span-2" />
              <RecurringCard rows={data.recurring} />
            </div>
            <ForecastCard towerId={towerId} />
            <TechnicianCard rows={data.technicians} />
          </>
        )}
      </QueryView>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

function KpiGrid({ data }: { data: ManagerDashboard }) {
  const t = useTranslations('dashboard.kpi');
  const locale = useLocale();
  const k = data.kpis;
  const dash = '–';
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile
        label={t('open')}
        value={formatNumber(k.openTickets, locale)}
        hint={t('created', { count: k.created7D })}
        icon={TicketIcon}
      />
      <StatTile
        label={t('breached')}
        value={formatNumber(k.breachedOpen, locale)}
        icon={AlertOctagonIcon}
        tone={k.breachedOpen > 0 ? 'danger' : 'success'}
      />
      <StatTile
        label={t('atRisk')}
        value={formatNumber(k.atRiskOpen, locale)}
        icon={TimerIcon}
        tone={k.atRiskOpen > 0 ? 'warning' : 'success'}
      />
      <StatTile
        label={t('compliance')}
        value={
          k.slaCompliancePct === null ? dash : `${formatNumber(k.slaCompliancePct, locale, 1)}%`
        }
        icon={GaugeIcon}
        tone="success"
      />
      <StatTile
        label={t('resolution')}
        value={
          k.avgResolutionHours === null
            ? dash
            : t('hours', { value: formatNumber(k.avgResolutionHours, locale, 1) })
        }
        hint={t('resolved', { count: k.resolved7D })}
        icon={ClockIcon}
      />
      <StatTile
        label={t('rating')}
        value={k.avgRating === null ? dash : `${formatNumber(k.avgRating, locale, 1)} / 5`}
        icon={StarIcon}
        tone="warning"
      />
      <StatTile
        label={t('visitors')}
        value={formatNumber(k.visitorsToday, locale)}
        icon={UsersIcon}
      />
      <StatTile
        label={t('onPremises')}
        value={formatNumber(k.onPremises, locale)}
        hint={`${t('conflicts')}: ${formatNumber(k.offlineConflicts7D, locale)}`}
        icon={DoorOpenIcon}
      />
    </div>
  );
}

function TrendCard({ trend, className }: { trend: ManagerDashboard['trend']; className?: string }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const rtl = locale === 'ar';
  const data = trend.map((point) => ({ ...point, label: formatDayMonth(point.day, locale) }));
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('trend')}</CardTitle>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-chart-1" aria-hidden />
            {t('created')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-chart-2" aria-hidden />
            {t('resolvedSeries')}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="fill-created" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={axisTick}
                reversed={rtl}
                minTickGap={28}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={axisTick}
                allowDecimals={false}
                orientation={rtl ? 'right' : 'left'}
                width={32}
              />
              <Tooltip content={<ChartTooltip locale={locale} />} />
              <Area
                type="monotone"
                dataKey="created"
                name={t('created')}
                stroke="var(--chart-1)"
                strokeWidth={2}
                fill="url(#fill-created)"
              />
              <Area
                type="monotone"
                dataKey="resolved"
                name={t('resolvedSeries')}
                stroke="var(--chart-2)"
                strokeWidth={2}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function CategoryCard({ rows }: { rows: ManagerDashboard['byCategory'] }) {
  const t = useTranslations('dashboard');
  const sorted = [...rows].sort((a, b) => b.open - a.open || b.last30D - a.last30D);
  const max = Math.max(1, ...sorted.map((row) => row.open));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('byCategory')}</CardTitle>
        <CardDescription>{t('last30')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid grid-cols-1 gap-3.5">
          {sorted.map((row) => (
            <li
              key={row.category}
              className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm"
            >
              <CategoryLabel category={row.category} className="truncate" />
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-500"
                  style={{ width: `${(row.open / max) * 100}%` }}
                />
              </div>
              <span className="tabular w-16 text-end">
                <span className="font-semibold">{row.open}</span>
                <span className="text-muted-foreground"> / {row.last30D}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function AttentionCard({ towerId, className }: { towerId: string; className?: string }) {
  const t = useTranslations('dashboard');
  const tt = useTranslations('tickets');
  const now = useNow();
  const query = useQuery({
    queryKey: ['tickets', 'attention', towerId],
    queryFn: () => api<TicketPage>('/tickets', { query: { active: true, towerId, pageSize: 100 } }),
  });
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t('slaQueue')}</CardTitle>
        <CardDescription>{t('slaQueueHint')}</CardDescription>
      </CardHeader>
      <CardContent>
        <QueryView query={query} loading={<LoadingBlock rows={5} />}>
          {(page) => {
            const urgent = page.items
              .filter((ticket) => ticket.slaState === 'breached' || ticket.slaState === 'at_risk')
              .sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt))
              .slice(0, 7);
            if (!urgent.length) {
              return <EmptyState icon={CheckCircle2Icon} title={t('nothingUrgent')} />;
            }
            return (
              <ul className="divide-y">
                {urgent.map((ticket) => (
                  <li key={ticket.id}>
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className="-mx-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-muted/60"
                    >
                      <span className="tabular text-xs text-muted-foreground">
                        #{ticket.number}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium" dir="auto">
                        {ticket.title}
                      </span>
                      <span className="hidden text-xs text-muted-foreground md:inline">
                        {ticket.locationLabel}
                      </span>
                      <PriorityBadge priority={ticket.priority} />
                      <SlaBadge ticket={ticket} now={now} />
                      <span className="hidden w-28 truncate text-end text-xs text-muted-foreground sm:inline">
                        {ticket.assignee?.name ?? tt('unassigned')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            );
          }}
        </QueryView>
      </CardContent>
    </Card>
  );
}

function RecurringCard({ rows }: { rows: ManagerDashboard['recurring'] }) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  return (
    <Card>
      <CardHeader>
        <div className="grid gap-1">
          <CardTitle className="flex items-center gap-2">
            <RepeatIcon className="size-4 text-warning" aria-hidden />
            {t('recurring')}
          </CardTitle>
          <CardDescription>{t('recurringHint')}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noRecurring')}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3">
            {rows.slice(0, 5).map((row) => (
              <li key={`${row.towerId}-${row.assetLabel}`} className="rounded-lg border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{row.assetLabel}</p>
                    <p className="text-xs text-muted-foreground">{row.towerName}</p>
                  </div>
                  <Badge tone="warning">×{row.count}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <CategoryLabel category={row.category} />
                  <span>
                    {t('recurringItem', {
                      count: row.count,
                      date: formatDate(row.firstAt, locale),
                    })}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {row.ticketIds.map((id, index) => (
                    <Link
                      key={id}
                      href={`/tickets/${id}`}
                      className="tabular rounded-md bg-muted px-1.5 py-0.5 text-xs hover:bg-primary/10 hover:text-primary"
                    >
                      #{row.ticketNumbers[index]}
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

interface ForecastRow {
  label: string;
  actual?: number;
  mean?: number;
  base?: number;
  band?: number;
  lower?: number;
  upper?: number;
}

function ForecastTooltip({
  active,
  payload,
  locale,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ForecastRow }>;
  locale: string;
}) {
  const t = useTranslations('dashboard');
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{row.label}</p>
      {row.actual !== undefined ? (
        <p>
          {t('history')}: <span className="tabular font-medium">{row.actual}</span>
        </p>
      ) : null}
      {row.mean !== undefined && row.lower !== undefined ? (
        <>
          <p>
            {t('forecastSeries')}:{' '}
            <span className="tabular font-medium">{formatNumber(row.mean, locale, 1)}</span>
          </p>
          <p className="text-muted-foreground">
            {t('band')}: {formatNumber(row.lower, locale, 1)} –{' '}
            {formatNumber(row.upper ?? 0, locale, 1)}
          </p>
        </>
      ) : null}
    </div>
  );
}

function ForecastCard({ towerId }: { towerId: string }) {
  const t = useTranslations('dashboard');
  const tc = useTranslations('category');
  const locale = useLocale();
  const rtl = locale === 'ar';
  const [category, setCategory] = useState<Category | ''>('ac_hvac');
  const query = useQuery({
    queryKey: ['dashboard', 'forecast', towerId, category],
    queryFn: () =>
      api<Forecast>('/dashboard/forecast', { query: { towerId, category, horizon: 12 } }),
    staleTime: 5 * 60_000,
  });

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{t('forecast')}</CardTitle>
          <CardDescription>{t('forecastHint')}</CardDescription>
        </div>
        <NativeSelect
          aria-label={t('forecastCategory')}
          className="h-9 w-auto min-w-44 text-sm"
          value={category}
          onChange={(event) => setCategory(event.target.value as Category | '')}
        >
          <option value="">{t('allCategories')}</option>
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {tc(item)}
            </option>
          ))}
        </NativeSelect>
      </CardHeader>
      <CardContent>
        <QueryView query={query} loading={<Skeleton className="h-72 rounded-xl" />}>
          {(forecast) => {
            const history = forecast.history.slice(-40);
            const rows: ForecastRow[] = history.map((week) => ({
              label: formatDayMonth(week.weekStart, locale),
              actual: week.count,
            }));
            const last = rows.at(-1);
            if (last) {
              // Join the forecast line to the last observed week.
              last.mean = last.actual;
              last.base = last.actual;
              last.band = 0;
            }
            for (const point of forecast.points) {
              const lower = Math.max(0, point.lower);
              rows.push({
                label: formatDayMonth(point.weekStart, locale),
                mean: point.mean,
                base: lower,
                band: Math.max(0, point.upper - lower),
                lower,
                upper: point.upper,
              });
            }
            return (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_14rem]">
                <div className="h-72" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={axisTick}
                        reversed={rtl}
                        minTickGap={28}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={axisTick}
                        allowDecimals={false}
                        orientation={rtl ? 'right' : 'left'}
                        width={32}
                      />
                      <Tooltip content={<ForecastTooltip locale={locale} />} />
                      <Area
                        dataKey="base"
                        stackId="band"
                        stroke="none"
                        fill="transparent"
                        isAnimationActive={false}
                      />
                      <Area
                        dataKey="band"
                        stackId="band"
                        stroke="none"
                        fill="var(--chart-1)"
                        fillOpacity={0.16}
                        name={t('band')}
                      />
                      <Line
                        dataKey="actual"
                        name={t('history')}
                        stroke="var(--chart-5)"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        dataKey="mean"
                        name={t('forecastSeries')}
                        stroke="var(--chart-1)"
                        strokeWidth={2.5}
                        strokeDasharray="6 4"
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <dl className="grid grid-cols-1 content-start gap-3">
                  <div className="rounded-xl bg-primary/10 p-4">
                    <dt className="text-xs text-primary">{t('next4')}</dt>
                    <dd className="tabular font-display text-3xl font-semibold text-primary">
                      {formatNumber(forecast.next4Weeks, locale)}
                    </dd>
                  </div>
                  <div className="rounded-xl border p-4">
                    <dt className="text-xs text-muted-foreground">{t('lastYear')}</dt>
                    <dd className="tabular font-display text-2xl font-semibold">
                      {formatNumber(forecast.samePeriodLastYear, locale)}
                    </dd>
                  </div>
                  {forecast.peakWeek ? (
                    <div className="rounded-xl border p-4">
                      <dt className="text-xs text-muted-foreground">{t('peak')}</dt>
                      <dd className="font-semibold">{formatDate(forecast.peakWeek, locale)}</dd>
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {t('method', { method: forecast.method.replace('_', '-') })}
                  </p>
                </dl>
              </div>
            );
          }}
        </QueryView>
      </CardContent>
    </Card>
  );
}

function TechnicianCard({ rows }: { rows: ManagerDashboard['technicians'] }) {
  const t = useTranslations('dashboard');
  const tc = useTranslations('category');
  const max = Math.max(1, ...rows.map((row) => row.assigned + row.inProgress + row.onHold));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('technicians')}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="border-b text-start text-xs text-muted-foreground">
              <th className="py-2 text-start font-medium">{t('techColumns.name')}</th>
              <th className="py-2 text-end font-medium">{t('techColumns.assigned')}</th>
              <th className="py-2 text-end font-medium">{t('techColumns.inProgress')}</th>
              <th className="py-2 text-end font-medium">{t('techColumns.onHold')}</th>
              <th className="w-48 py-2 ps-6 text-start font-medium" />
              <th className="py-2 text-end font-medium">{t('techColumns.resolved')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => {
              const load = row.assigned + row.inProgress + row.onHold;
              return (
                <tr key={row.id}>
                  <td className="py-2.5">
                    <p className="font-medium">{row.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.skills
                        .map((skill) =>
                          (CATEGORIES as readonly string[]).includes(skill)
                            ? tc(skill as Category)
                            : skill,
                        )
                        .join(' · ')}
                    </p>
                  </td>
                  <td className="tabular py-2.5 text-end">{row.assigned}</td>
                  <td className="tabular py-2.5 text-end">{row.inProgress}</td>
                  <td className="tabular py-2.5 text-end">{row.onHold}</td>
                  <td className="py-2.5 ps-6">
                    <div
                      className="flex h-2 overflow-hidden rounded-full bg-muted"
                      title={String(load)}
                    >
                      <div
                        className="bg-chart-2"
                        style={{ width: `${(row.assigned / max) * 100}%` }}
                      />
                      <div
                        className="bg-chart-1"
                        style={{ width: `${(row.inProgress / max) * 100}%` }}
                      />
                      <div
                        className="bg-chart-3"
                        style={{ width: `${(row.onHold / max) * 100}%` }}
                      />
                    </div>
                  </td>
                  <td className={cn('tabular py-2.5 text-end font-medium')}>{row.resolved7D}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
