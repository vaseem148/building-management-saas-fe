'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  Loader2Icon,
  MailPlusIcon,
  SearchIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, LoadingBlock, PageHeader, QueryView } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api/client';
import type { Invite, Unit, UnitPage } from '@/lib/api/types';
import { SITE_URL } from '@/lib/config';
import { formatNumber } from '@/lib/format';
import { useDebounced } from '@/lib/hooks/use-debounced';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';

const PAGE_SIZE = 25;

export function UnitsView() {
  const t = useTranslations('units');
  const tc = useTranslations('common');
  const locale = useLocale();
  const { towerId } = useTowerScope();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [inviteFor, setInviteFor] = useState<Unit | null>(null);
  const q = useDebounced(search.trim(), 350);

  const filters = { towerId, q, page, pageSize: PAGE_SIZE };
  const query = useQuery({
    queryKey: ['units', filters],
    queryFn: () => api<UnitPage>('/units', { query: filters }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-5">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="relative max-w-md">
        <SearchIcon
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder={t('search')}
          aria-label={tc('search')}
          className="ps-9"
        />
      </div>

      <QueryView query={query} loading={<LoadingBlock rows={10} />}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title={tc('emptyTitle')} />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[56rem] text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-medium">{t('unit')}</th>
                      <th className="px-3 py-2.5 text-start font-medium">{t('type')}</th>
                      <th className="px-3 py-2.5 text-start font-medium">{t('residents')}</th>
                      <th className="px-3 py-2.5 text-end font-medium">{t('openTickets')}</th>
                      <th className="px-4 py-2.5 text-end font-medium" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.items.map((unit) => (
                      <tr key={unit.id} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5">
                          <p className="tabular font-semibold">{unit.number}</p>
                          <p className="text-xs text-muted-foreground">
                            {unit.towerName} · {t('floor')} {unit.floor}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <p>{t(`types.${unit.unitType}`)}</p>
                          <p className="text-xs text-muted-foreground">
                            {t('size', { size: formatNumber(unit.sizeSqft, locale) })}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          {unit.residents.length === 0 ? (
                            <Badge>{t('vacant')}</Badge>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {unit.residents.map((resident) => (
                                <span
                                  key={resident.id}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs"
                                >
                                  {resident.name}
                                  <span className="text-muted-foreground">
                                    {t(resident.relation)}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                          {unit.pendingInvites > 0 ? (
                            <p className="mt-1 text-xs text-primary">
                              {t('pending', { count: unit.pendingInvites })}
                            </p>
                          ) : null}
                        </td>
                        <td className="tabular px-3 py-2.5 text-end">
                          {unit.openTickets > 0 ? (
                            <Badge tone="info">{unit.openTickets}</Badge>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-end">
                          {unit.unitType !== 'retail' ? (
                            <Button size="sm" variant="outline" onClick={() => setInviteFor(unit)}>
                              <MailPlusIcon aria-hidden />
                              {t('invite')}
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5 text-sm">
                <span className="text-muted-foreground">{tc('total', { count: data.total })}</span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    <ChevronLeftIcon className="rtl:rotate-180" aria-hidden />
                    {tc('previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page * PAGE_SIZE >= data.total}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    {tc('next')}
                    <ChevronRightIcon className="rtl:rotate-180" aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
          )
        }
      </QueryView>

      <InviteDialog unit={inviteFor} onClose={() => setInviteFor(null)} />
    </div>
  );
}

function InviteDialog({ unit, onClose }: { unit: Unit | null; onClose: () => void }) {
  const t = useTranslations('units');
  const tc = useTranslations('common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [relation, setRelation] = useState<'owner' | 'tenant'>('tenant');
  const [created, setCreated] = useState<Invite | null>(null);

  const invite = useMutation({
    mutationFn: () =>
      api<Invite>('/invites', {
        method: 'POST',
        body: { unitId: unit?.id, name: name.trim(), email: email.trim(), relation },
      }),
    onSuccess: (result) => {
      setCreated(result);
      toast.success(t('inviteSent', { email: result.email }));
      void queryClient.invalidateQueries({ queryKey: ['units'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });

  function close() {
    setName('');
    setEmail('');
    setCreated(null);
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    invite.mutate();
  }

  // The API returns a localized path such as /en/invite/<token>; keep the manager's language.
  const link = created?.invitePath
    ? `${SITE_URL}${created.invitePath.replace(/^\/(en|ar)\//, `/${locale}/`)}`
    : null;

  return (
    <Dialog open={unit !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('inviteTitle', { unit: unit?.number ?? '' })}</DialogTitle>
          <DialogDescription>{unit?.towerName}</DialogDescription>
        </DialogHeader>
        {created && link ? (
          <div className="grid grid-cols-1 gap-3">
            <p className="text-sm text-muted-foreground">{t('inviteLink')}</p>
            <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-2">
              <code className="min-w-0 flex-1 truncate text-xs" dir="ltr">
                {link}
              </code>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard.writeText(link).then(() => toast.success(tc('copied')));
                }}
              >
                <CopyIcon aria-hidden />
                {tc('copy')}
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={close}>{tc('close')}</Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="grid grid-cols-1 gap-4">
            <Field label={t('name')} htmlFor="invite-name">
              <Input
                id="invite-name"
                required
                minLength={2}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field label={t('email')} htmlFor="invite-email">
              <Input
                id="invite-email"
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label={t('relation')} htmlFor="invite-relation">
              <NativeSelect
                id="invite-relation"
                value={relation}
                onChange={(event) => setRelation(event.target.value as 'owner' | 'tenant')}
              >
                <option value="tenant">{t('tenant')}</option>
                <option value="owner">{t('owner')}</option>
              </NativeSelect>
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={invite.isPending}>
                {invite.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                {t('send')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
