'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellIcon,
  CheckIcon,
  ClipboardCheckIcon,
  DoorOpenIcon,
  PlusCircleIcon,
  QrCodeIcon,
  TicketIcon,
  UserCheckIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { EmptyState, LoadingBlock, QueryView, StatTile } from '@/components/states';
import { CATEGORY_ICONS, StatusBadge } from '@/components/tickets/chips';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import type { Notice, ResidentHome, TicketPage, WalkIn } from '@/lib/api/types';
import { useAuth, useMe } from '@/lib/auth/auth-provider';
import { formatRelative } from '@/lib/format';

export function ResidentHomeView() {
  const t = useTranslations('home');
  const tn = useTranslations('notices');
  const tc = useTranslations('common');
  const locale = useLocale();
  const auth = useAuth();
  const me = useMe();
  const firstName = auth.status === 'authenticated' ? auth.user.name.split(' ')[0] : '';
  const unit = me.data?.units[0];
  const tower = me.data?.towers.find((item) => item.id === unit?.towerId) ?? me.data?.towers[0];

  const home = useQuery({
    queryKey: ['resident-home'],
    queryFn: () => api<ResidentHome>('/dashboard/resident'),
  });
  const tickets = useQuery({
    queryKey: ['tickets', 'resident'],
    queryFn: () => api<TicketPage>('/tickets', { query: { pageSize: 6 } }),
  });
  const notices = useQuery({
    queryKey: ['notices', 'resident'],
    queryFn: () => api<Notice[]>('/notices'),
  });

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-slate-900 text-white shadow-lg">
        {tower?.imageUrl ? (
          <Image
            src={tower.imageUrl}
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 64rem, 100vw"
            className="object-cover opacity-60"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
        <div className="relative flex min-h-44 flex-col justify-end gap-1 p-5 sm:min-h-52 sm:p-7">
          <p className="text-sm text-white/80">
            {unit && tower
              ? t('unit', {
                  unit: unit.number,
                  tower: locale === 'ar' ? tower.nameAr : tower.name,
                })
              : null}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            {t('greeting', { name: firstName })}
          </h1>
        </div>
      </section>

      <WalkInRequests />

      <div className="grid grid-cols-2 gap-3">
        <Button
          asChild
          size="xl"
          className="h-auto min-h-16 justify-start py-3 text-start leading-tight whitespace-normal"
        >
          <Link href="/home/report">
            <PlusCircleIcon className="size-5" aria-hidden />
            {t('reportCta')}
          </Link>
        </Button>
        <Button
          asChild
          size="xl"
          variant="outline"
          className="h-auto min-h-16 justify-start py-3 text-start leading-tight whitespace-normal"
        >
          <Link href="/home/passes">
            <QrCodeIcon className="size-5" aria-hidden />
            {t('passCta')}
          </Link>
        </Button>
      </div>

      <QueryView
        query={home}
        loading={
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-24 rounded-xl" />
            ))}
          </div>
        }
      >
        {(data) => (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatTile label={t('openTickets')} value={data.openTickets} icon={TicketIcon} />
            <StatTile
              label={t('awaiting')}
              value={data.awaitingConfirmation}
              icon={ClipboardCheckIcon}
              tone={data.awaitingConfirmation ? 'warning' : 'default'}
            />
            <StatTile label={t('activePasses')} value={data.activePasses} icon={QrCodeIcon} />
            <StatTile label={t('visitorsToday')} value={data.visitorsToday} icon={DoorOpenIcon} />
            <StatTile
              label={t('unreadNotices')}
              value={data.unreadNotices}
              icon={BellIcon}
              tone={data.unreadNotices ? 'warning' : 'default'}
            />
          </div>
        )}
      </QueryView>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('myTickets')}</CardTitle>
          </CardHeader>
          <CardContent>
            <QueryView query={tickets} loading={<LoadingBlock rows={3} />}>
              {(page) =>
                page.items.length === 0 ? (
                  <EmptyState title={t('noTickets')} />
                ) : (
                  <ul className="divide-y">
                    {page.items.map((ticket) => {
                      const Icon = CATEGORY_ICONS[ticket.category];
                      return (
                        <li key={ticket.id}>
                          <Link
                            href={`/tickets/${ticket.id}`}
                            className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-muted/50"
                          >
                            <span className="grid size-9 shrink-0 grid-cols-1 place-items-center rounded-lg bg-muted">
                              <Icon className="size-4 text-muted-foreground" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium" dir="auto">
                                {ticket.title}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                #{ticket.number} · {formatRelative(ticket.updatedAt, locale)}
                              </span>
                            </span>
                            <StatusBadge status={ticket.status} />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )
              }
            </QueryView>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t('notices')}</CardTitle>
            <Link href="/home/notices" className="text-sm text-primary hover:underline">
              {tc('viewAll')}
            </Link>
          </CardHeader>
          <CardContent>
            <QueryView query={notices} loading={<LoadingBlock rows={3} />}>
              {(items) =>
                items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{tn('empty')}</p>
                ) : (
                  <ul className="grid grid-cols-1 gap-3">
                    {items.slice(0, 3).map((notice) => (
                      <li key={notice.id} className="rounded-lg border p-3">
                        <div className="flex items-center gap-2">
                          {!notice.read ? (
                            <span
                              className="size-2 rounded-full bg-primary"
                              aria-label={tn('unread')}
                            />
                          ) : null}
                          <p className="truncate text-sm font-medium">
                            {locale === 'ar' ? notice.titleAr : notice.titleEn}
                          </p>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {locale === 'ar' ? notice.bodyAr : notice.bodyEn}
                        </p>
                      </li>
                    ))}
                  </ul>
                )
              }
            </QueryView>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Visitors waiting at the gate without a pass: the resident lets them in from here. */
function WalkInRequests() {
  const t = useTranslations('home');
  const tp = useTranslations('purpose');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['walk-ins', 'resident'],
    queryFn: () => api<WalkIn[]>('/walk-ins'),
    refetchInterval: 30_000,
  });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api<WalkIn>(`/walk-ins/${id}/decision`, { method: 'POST', body: { approve } }),
    onSuccess: (walkIn) => {
      toast.success(t(walkIn.status === 'approved' ? 'approved' : 'denied'));
      void queryClient.invalidateQueries({ queryKey: ['walk-ins'] });
      void queryClient.invalidateQueries({ queryKey: ['resident-home'] });
    },
  });
  const pending = (query.data ?? []).filter((item) => item.status === 'pending');
  if (!pending.length) return null;
  return (
    <section className="space-y-3" aria-live="polite">
      <h2 className="flex items-center gap-2 font-semibold">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-warning opacity-70" />
          <span className="relative inline-flex size-2.5 rounded-full bg-warning" />
        </span>
        {t('walkIns')}
      </h2>
      {pending.map((walkIn) => (
        <div
          key={walkIn.id}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4"
        >
          <UserCheckIcon className="size-6 text-warning" aria-hidden />
          <p className="min-w-0 flex-1 font-medium">
            {t('walkInText', { name: walkIn.visitorName, purpose: tp(walkIn.purpose) })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="success"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: walkIn.id, approve: true })}
            >
              <CheckIcon aria-hidden />
              {t('approve')}
            </Button>
            <Button
              variant="outline"
              disabled={decide.isPending}
              onClick={() => decide.mutate({ id: walkIn.id, approve: false })}
            >
              <XIcon aria-hidden />
              {t('deny')}
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
