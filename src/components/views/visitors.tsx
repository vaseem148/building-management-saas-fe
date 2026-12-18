'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangleIcon,
  BanIcon,
  Loader2Icon,
  LogOutIcon,
  PlusIcon,
  ScanLineIcon,
  Trash2Icon,
  WifiOffIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, LoadingBlock, PageHeader, QueryView } from '@/components/states';
import { Badge, type Tone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Link } from '@/i18n/navigation';
import { ApiError, api } from '@/lib/api/client';
import type { Blacklisted, GateEvent, GateResult, Visit } from '@/lib/api/types';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';

export const RESULT_TONES: Record<GateResult, Tone> = {
  accepted: 'success',
  duplicate: 'warning',
  already_used: 'warning',
  revoked: 'danger',
  expired: 'danger',
  not_yet_valid: 'warning',
  wrong_tower: 'danger',
  invalid_signature: 'danger',
  blacklisted: 'danger',
  unknown: 'danger',
};

export function VisitorsView() {
  const t = useTranslations('visitors');
  const tg = useTranslations('gate');
  const tr = useTranslations('gateResult');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { towerId: scoped, towers, nameOf } = useTowerScope();
  const [picked, setPicked] = useState('');
  const towerId = picked || scoped || towers[0]?.id || '';

  const events = useQuery({
    queryKey: ['gate', 'events', towerId],
    queryFn: () => api<GateEvent[]>(`/gate/${towerId}/events`, { query: { limit: 40 } }),
    enabled: Boolean(towerId),
  });
  const inside = useQuery({
    queryKey: ['gate', 'on-premises', towerId],
    queryFn: () => api<Visit[]>(`/gate/${towerId}/on-premises`),
    enabled: Boolean(towerId),
  });
  const checkOut = useMutation({
    mutationFn: (visitId: string) => api(`/gate/visits/${visitId}/check-out`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(tg('checkedOut'));
      void queryClient.invalidateQueries({ queryKey: ['gate'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <>
            {towers.length > 1 ? (
              <NativeSelect
                aria-label={tg('pickTower')}
                className="h-9 w-auto text-sm"
                value={towerId}
                onChange={(event) => setPicked(event.target.value)}
              >
                {towers.map((tower) => (
                  <option key={tower.id} value={tower.id}>
                    {nameOf(tower)}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/gate">
                <ScanLineIcon aria-hidden />
                {t('openGate')}
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardHeader>
            <CardTitle>{t('events')}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <QueryView query={events} loading={<LoadingBlock rows={8} />}>
              {(rows) =>
                rows.length === 0 ? (
                  <EmptyState title={tg('nobodyInside')} />
                ) : (
                  <table className="w-full min-w-[40rem] text-sm">
                    <tbody className="divide-y">
                      {rows.map((event) => (
                        <tr key={event.id}>
                          <td className="py-2.5 pe-3 text-xs whitespace-nowrap text-muted-foreground">
                            {formatDateTime(event.scannedAt, locale)}
                          </td>
                          <td className="py-2.5 pe-3">{t(`kind.${event.kind}`)}</td>
                          <td className="py-2.5 pe-3 font-medium">{event.visitorName ?? '—'}</td>
                          <td className="py-2.5 pe-3">
                            <div className="flex flex-wrap gap-1.5">
                              <Badge tone={RESULT_TONES[event.result]}>{tr(event.result)}</Badge>
                              {event.offline ? (
                                <Badge tone="info">
                                  <WifiOffIcon className="size-3" aria-hidden />
                                  {tg('offlineBadge')}
                                </Badge>
                              ) : null}
                              {event.flagged ? (
                                <Badge tone="warning">
                                  <AlertTriangleIcon className="size-3" aria-hidden />
                                  {tg('flagged')}
                                </Badge>
                              ) : null}
                            </div>
                            {event.note ? (
                              <p className="mt-1 text-xs text-muted-foreground">{event.note}</p>
                            ) : null}
                          </td>
                          <td className="py-2.5 text-end text-xs text-muted-foreground">
                            {event.guardName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              }
            </QueryView>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{tg('onPremises')}</CardTitle>
            </CardHeader>
            <CardContent>
              <QueryView query={inside} loading={<LoadingBlock rows={3} />}>
                {(visits) =>
                  visits.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{tg('nobodyInside')}</p>
                  ) : (
                    <ul className="divide-y">
                      {visits.slice(0, 12).map((visit) => (
                        <li key={visit.id} className="flex items-center gap-3 py-2 text-sm">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{visit.visitorName}</p>
                            <p className="text-xs text-muted-foreground">
                              {visit.unitNumber} ·{' '}
                              {tg('since', { time: formatRelative(visit.enteredAt, locale) })}
                            </p>
                          </div>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={tg('checkOut')}
                            title={tg('checkOut')}
                            disabled={checkOut.isPending}
                            onClick={() => checkOut.mutate(visit.id)}
                          >
                            <LogOutIcon aria-hidden />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )
                }
              </QueryView>
            </CardContent>
          </Card>
          <BlacklistCard towerId={towerId} />
        </div>
      </div>
    </div>
  );
}

function BlacklistCard({ towerId }: { towerId: string }) {
  const t = useTranslations('visitors');
  const tc = useTranslations('common');
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', plate: '', reason: '' });
  const query = useQuery({
    queryKey: ['gate', 'blacklist', towerId],
    queryFn: () => api<Blacklisted[]>('/blacklist', { query: { towerId } }),
    enabled: Boolean(towerId),
  });
  const add = useMutation({
    mutationFn: () =>
      api<Blacklisted>('/blacklist', {
        method: 'POST',
        body: {
          towerId,
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          plate: form.plate.trim() || null,
          reason: form.reason.trim(),
        },
      }),
    onSuccess: () => {
      toast.success(t('added'));
      setOpen(false);
      setForm({ name: '', phone: '', plate: '', reason: '' });
      void queryClient.invalidateQueries({ queryKey: ['gate'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/blacklist/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('removed'));
      void queryClient.invalidateQueries({ queryKey: ['gate'] });
    },
  });
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    add.mutate();
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <BanIcon className="size-4 text-destructive" aria-hidden />
          {t('blacklist')}
        </CardTitle>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <PlusIcon aria-hidden />
          {t('add')}
        </Button>
      </CardHeader>
      <CardContent>
        <QueryView query={query} loading={<LoadingBlock rows={2} />}>
          {(entries) =>
            entries.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('empty')}</p>
            ) : (
              <ul className="divide-y">
                {entries.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-3 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{entry.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {[entry.phone, entry.plate].filter(Boolean).join(' · ')}
                      </p>
                      <p className="text-xs">{entry.reason}</p>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t('remove')}
                      title={t('remove')}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(entry.id)}
                    >
                      <Trash2Icon className="text-muted-foreground" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={tc('close')}>
          <DialogHeader>
            <DialogTitle>{t('add')}</DialogTitle>
          </DialogHeader>
          <form className="grid grid-cols-1 gap-4" onSubmit={submit}>
            <Field label={t('name')} htmlFor="bl-name">
              <Input id="bl-name" required minLength={2} value={form.name} onChange={set('name')} />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('phone')} htmlFor="bl-phone">
                <Input id="bl-phone" dir="ltr" value={form.phone} onChange={set('phone')} />
              </Field>
              <Field label={t('plate')} htmlFor="bl-plate">
                <Input id="bl-plate" dir="ltr" value={form.plate} onChange={set('plate')} />
              </Field>
            </div>
            <Field label={t('reason')} htmlFor="bl-reason">
              <Input
                id="bl-reason"
                required
                minLength={3}
                value={form.reason}
                onChange={set('reason')}
              />
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {tc('cancel')}
              </Button>
              <Button type="submit" variant="destructive" disabled={add.isPending}>
                {add.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                {t('add')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
