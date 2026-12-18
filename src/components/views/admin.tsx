'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BanknoteIcon,
  Building2Icon,
  BuildingIcon,
  CircleDollarSignIcon,
  HomeIcon,
  Loader2Icon,
  PlusIcon,
  ReceiptIcon,
  TicketIcon,
  UsersIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { LoadingBlock, PageHeader, QueryView, StatTile } from '@/components/states';
import { Badge, type Tone } from '@/components/ui/badge';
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
import type { Invoice, Org, OrgCreated, PlatformStats } from '@/lib/api/types';
import { formatAed, formatNumber } from '@/lib/format';
import { InvoiceTable } from './billing';

const STATUS_TONES: Record<Org['status'], Tone> = {
  active: 'success',
  trial: 'info',
  suspended: 'danger',
};
const PLANS: readonly Org['plan'][] = ['starter', 'growth', 'enterprise'];

export function AdminView() {
  const t = useTranslations('admin');
  const tb = useTranslations('billing');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [invoicesFor, setInvoicesFor] = useState<Org | null>(null);

  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api<PlatformStats>('/admin/stats'),
  });
  const orgs = useQuery({ queryKey: ['admin', 'orgs'], queryFn: () => api<Org[]>('/admin/orgs') });
  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Org['status'] }) =>
      api<Org>(`/admin/orgs/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin'] }),
    onError: (error) => toast.error(error instanceof ApiError ? error.message : String(error)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon aria-hidden />
            {t('newOrg')}
          </Button>
        }
      />
      <QueryView query={stats} loading={<LoadingBlock rows={2} />}>
        {(data) => (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label={t('stats.orgs')}
              value={`${formatNumber(data.activeOrganizations, locale)} / ${formatNumber(data.organizations, locale)}`}
              icon={BuildingIcon}
            />
            <StatTile
              label={t('stats.towers')}
              value={formatNumber(data.towers, locale)}
              icon={Building2Icon}
            />
            <StatTile
              label={t('stats.units')}
              value={formatNumber(data.units, locale)}
              icon={HomeIcon}
            />
            <StatTile
              label={t('stats.residents')}
              value={formatNumber(data.residents, locale)}
              icon={UsersIcon}
            />
            <StatTile
              label={t('stats.tickets')}
              value={formatNumber(data.ticketsThisMonth, locale)}
              icon={TicketIcon}
            />
            <StatTile
              label={t('stats.mrr')}
              value={formatAed(data.mrrAed, locale)}
              icon={CircleDollarSignIcon}
              tone="success"
            />
            <StatTile
              label={t('stats.outstanding')}
              value={formatAed(data.outstandingAed, locale)}
              icon={BanknoteIcon}
              tone={data.outstandingAed > 0 ? 'warning' : 'success'}
            />
          </div>
        )}
      </QueryView>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">{t('orgs')}</h2>
        <QueryView query={orgs} loading={<LoadingBlock rows={4} />}>
          {(rows) => (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[60rem] text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-medium">{t('columns.name')}</th>
                    <th className="px-3 py-2.5 text-start font-medium">{t('columns.plan')}</th>
                    <th className="px-3 py-2.5 text-start font-medium">{t('columns.status')}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t('columns.towers')}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t('columns.units')}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t('columns.openTickets')}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t('columns.monthly')}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{t('columns.outstanding')}</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((org) => (
                    <tr key={org.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{org.name}</p>
                        <p className="text-xs text-muted-foreground">{org.billingEmail}</p>
                      </td>
                      <td className="px-3 py-3">{tb(`plans.${org.plan}`)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={STATUS_TONES[org.status]}>
                          {t(`orgStatus.${org.status}`)}
                        </Badge>
                      </td>
                      <td className="tabular px-3 py-3 text-end">{org.towers}</td>
                      <td className="tabular px-3 py-3 text-end">
                        {formatNumber(org.units, locale)}
                      </td>
                      <td className="tabular px-3 py-3 text-end">{org.openTickets}</td>
                      <td className="tabular px-3 py-3 text-end">
                        {formatAed(org.monthlyAed, locale)}
                      </td>
                      <td className="tabular px-3 py-3 text-end">
                        {org.outstandingAed > 0 ? (
                          <span className="font-medium text-warning">
                            {formatAed(org.outstandingAed, locale)}
                          </span>
                        ) : (
                          formatAed(0, locale)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setInvoicesFor(org)}>
                            <ReceiptIcon aria-hidden />
                            {tb('invoices')}
                          </Button>
                          <Button
                            size="sm"
                            variant={org.status === 'suspended' ? 'secondary' : 'ghost'}
                            disabled={update.isPending}
                            onClick={() =>
                              update.mutate({
                                id: org.id,
                                status: org.status === 'suspended' ? 'active' : 'suspended',
                              })
                            }
                          >
                            {org.status === 'suspended' ? t('activate') : t('suspend')}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </QueryView>
      </section>

      <CreateOrgDialog open={creating} onClose={() => setCreating(false)} />
      <InvoicesDialog org={invoicesFor} onClose={() => setInvoicesFor(null)} />
    </div>
  );
}

function CreateOrgDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('admin');
  const tb = useTranslations('billing');
  const tc = useTranslations('common');
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    plan: 'growth' as Org['plan'],
    billingEmail: '',
    adminName: '',
    adminEmail: '',
  });
  const [created, setCreated] = useState<OrgCreated | null>(null);
  const create = useMutation({
    mutationFn: () => api<OrgCreated>('/admin/orgs', { method: 'POST', body: form }),
    onSuccess: (result) => {
      setCreated(result);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  function close() {
    setCreated(null);
    setForm({ name: '', plan: 'growth', billingEmail: '', adminName: '', adminEmail: '' });
    onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('newOrg')}</DialogTitle>
        </DialogHeader>
        {created ? (
          <div className="grid grid-cols-1 gap-4">
            <p className="rounded-lg border bg-muted/50 p-3 text-sm" dir="auto">
              {t('created', { email: created.adminEmail, password: created.temporaryPassword })}
            </p>
            <DialogFooter>
              <Button onClick={close}>{tc('close')}</Button>
            </DialogFooter>
          </div>
        ) : (
          <form className="grid grid-cols-1 gap-4" onSubmit={submit}>
            <Field label={t('orgName')} htmlFor="org-name">
              <Input
                id="org-name"
                required
                minLength={2}
                value={form.name}
                onChange={set('name')}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('columns.plan')} htmlFor="org-plan">
                <NativeSelect id="org-plan" value={form.plan} onChange={set('plan')}>
                  {PLANS.map((plan) => (
                    <option key={plan} value={plan}>
                      {tb(`plans.${plan}`)}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label={t('billingEmail')} htmlFor="org-billing">
                <Input
                  id="org-billing"
                  type="email"
                  dir="ltr"
                  required
                  value={form.billingEmail}
                  onChange={set('billingEmail')}
                />
              </Field>
              <Field label={t('adminName')} htmlFor="org-admin-name">
                <Input
                  id="org-admin-name"
                  required
                  minLength={2}
                  value={form.adminName}
                  onChange={set('adminName')}
                />
              </Field>
              <Field label={t('adminEmail')} htmlFor="org-admin-email">
                <Input
                  id="org-admin-email"
                  type="email"
                  dir="ltr"
                  required
                  value={form.adminEmail}
                  onChange={set('adminEmail')}
                />
              </Field>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                {t('create')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InvoicesDialog({ org, onClose }: { org: Org | null; onClose: () => void }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['admin', 'invoices', org?.id],
    queryFn: () => api<Invoice[]>(`/admin/orgs/${org?.id}/invoices`),
    enabled: org !== null,
  });
  const generate = useMutation({
    mutationFn: () => api<Invoice>(`/admin/orgs/${org?.id}/invoices`, { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin'] }),
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });
  const pay = useMutation({
    mutationFn: (id: string) => api<Invoice>(`/admin/invoices/${id}/pay`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('paid'));
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
  return (
    <Dialog open={org !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl" closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('invoices', { name: org?.name ?? '' })}</DialogTitle>
          <DialogDescription>{org?.billingEmail}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[55vh] overflow-auto">
          <QueryView query={query} loading={<LoadingBlock rows={3} />}>
            {(invoices) => (
              <InvoiceTable
                invoices={invoices}
                action={(invoice) =>
                  invoice.status !== 'paid' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pay.isPending}
                      onClick={() => pay.mutate(invoice.id)}
                    >
                      {t('markPaid')}
                    </Button>
                  ) : null
                }
              />
            )}
          </QueryView>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={generate.isPending} onClick={() => generate.mutate()}>
            {generate.isPending ? (
              <Loader2Icon className="animate-spin" aria-hidden />
            ) : (
              <PlusIcon aria-hidden />
            )}
            {t('generate')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
