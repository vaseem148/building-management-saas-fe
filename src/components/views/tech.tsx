'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagonIcon,
  CheckCircle2Icon,
  ClipboardListIcon,
  HammerIcon,
  MapPinIcon,
  PlayIcon,
  StarIcon,
  TimerIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { EmptyState, LoadingBlock, PageHeader, QueryView, StatTile } from '@/components/states';
import { CATEGORY_ICONS, PriorityBadge, SlaBadge, StatusBadge } from '@/components/tickets/chips';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { ApiError, api } from '@/lib/api/client';
import type { TechnicianDashboard, TicketDetail, TicketPage } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-provider';
import { formatNumber } from '@/lib/format';
import { useNow } from '@/lib/hooks/use-now';
import { cn } from '@/lib/utils';

export function TechnicianView() {
  const t = useTranslations('tech');
  const th = useTranslations('home');
  const tc = useTranslations('category');
  const locale = useLocale();
  const now = useNow();
  const auth = useAuth();
  const queryClient = useQueryClient();
  const name = auth.status === 'authenticated' ? auth.user.name.split(' ')[0] : '';

  const stats = useQuery({
    queryKey: ['tech-dashboard'],
    queryFn: () => api<TechnicianDashboard>('/dashboard/technician'),
  });
  const queue = useQuery({
    queryKey: ['tickets', 'mine'],
    queryFn: () =>
      api<TicketPage>('/tickets', { query: { assignedToMe: true, active: true, pageSize: 50 } }),
  });
  const start = useMutation({
    mutationFn: (id: string) =>
      api<TicketDetail>(`/tickets/${id}/transitions`, {
        method: 'POST',
        body: { action: 'start' },
      }),
    onSuccess: (ticket) => {
      queryClient.setQueryData(['ticket', ticket.id], ticket);
      void queryClient.invalidateQueries({ queryKey: ['tickets'] });
      void queryClient.invalidateQueries({ queryKey: ['tech-dashboard'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : String(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={th('greeting', { name })} subtitle={t('subtitle')} />
      <QueryView query={stats} loading={<LoadingBlock rows={1} className="[&>*]:h-24" />}>
        {(data) => (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatTile label={t('assigned')} value={data.assigned} icon={ClipboardListIcon} />
            <StatTile label={t('inProgress')} value={data.inProgress} icon={HammerIcon} />
            <StatTile
              label={t('dueSoon')}
              value={data.dueSoon}
              icon={TimerIcon}
              tone={data.dueSoon ? 'warning' : 'default'}
            />
            <StatTile
              label={t('breached')}
              value={data.breached}
              icon={AlertOctagonIcon}
              tone={data.breached ? 'danger' : 'success'}
            />
            <StatTile
              label={t('resolvedToday')}
              value={data.resolvedToday}
              icon={CheckCircle2Icon}
              tone="success"
            />
            <StatTile
              label={t('rating')}
              value={data.avgRating === null ? '–' : formatNumber(data.avgRating, locale, 1)}
              icon={StarIcon}
              tone="warning"
            />
          </div>
        )}
      </QueryView>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
        <QueryView query={queue} loading={<LoadingBlock rows={4} className="[&>*]:h-28" />}>
          {(page) => {
            const items = [...page.items].sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt));
            if (!items.length) return <EmptyState icon={CheckCircle2Icon} title={t('empty')} />;
            return (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {items.map((ticket) => {
                  const Icon = CATEGORY_ICONS[ticket.category];
                  return (
                    <li
                      key={ticket.id}
                      className={cn(
                        'rounded-2xl border bg-card p-4 shadow-xs',
                        ticket.slaState === 'breached' && 'border-destructive/40',
                        ticket.slaState === 'at_risk' && 'border-warning/50',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className="grid size-10 shrink-0 grid-cols-1 place-items-center rounded-xl bg-primary/10 text-primary">
                          <Icon className="size-5" aria-label={tc(ticket.category)} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="tabular text-xs text-muted-foreground">#{ticket.number}</p>
                          <p className="font-semibold" dir="auto">
                            {ticket.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                            <MapPinIcon className="size-3.5" aria-hidden />
                            {ticket.locationLabel} · {ticket.towerName}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={ticket.priority} />
                        <StatusBadge status={ticket.status} />
                        <SlaBadge ticket={ticket} now={now} />
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        {ticket.status === 'assigned' ? (
                          <Button
                            size="lg"
                            disabled={start.isPending}
                            onClick={() => start.mutate(ticket.id)}
                          >
                            <PlayIcon className="rtl:-scale-x-100" aria-hidden />
                            {t('start')}
                          </Button>
                        ) : null}
                        <Button
                          asChild
                          size="lg"
                          variant="outline"
                          className={ticket.status === 'assigned' ? '' : 'col-span-2'}
                        >
                          <Link href={`/tickets/${ticket.id}`}>{t('open')}</Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            );
          }}
        </QueryView>
      </section>
    </div>
  );
}
