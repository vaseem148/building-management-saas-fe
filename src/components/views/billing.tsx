'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2Icon, CreditCardIcon, ReceiptIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadingBlock, PageHeader, QueryView, StatTile } from '@/components/states';
import { Badge, type Tone } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import type { Billing, Invoice } from '@/lib/api/types';
import { formatAed, formatDate, intlLocale } from '@/lib/format';

export const INVOICE_TONES: Record<Invoice['status'], Tone> = {
  due: 'warning',
  paid: 'success',
  overdue: 'danger',
};

export function formatPeriod(value: string, locale: string) {
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', year: 'numeric' }).format(
    new Date(value),
  );
}

export function BillingView() {
  const t = useTranslations('billing');
  const locale = useLocale();
  const query = useQuery({ queryKey: ['billing'], queryFn: () => api<Billing>('/org/billing') });
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <QueryView query={query} loading={<LoadingBlock rows={5} />}>
        {(billing) => (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatTile
                label={t('plan')}
                value={t(`plans.${billing.plan}`)}
                hint={t('perTower', { price: formatAed(billing.pricePerTowerAed, locale) })}
                icon={CreditCardIcon}
              />
              <StatTile
                label={billing.name}
                value={t('towers', { count: billing.towers })}
                icon={Building2Icon}
              />
              <StatTile
                label={t('monthly')}
                value={formatAed(billing.monthlyAed, locale)}
                icon={ReceiptIcon}
                tone="success"
              />
            </div>
            <Card>
              <CardHeader>
                <CardTitle>{t('invoices')}</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <InvoiceTable invoices={billing.invoices} />
              </CardContent>
            </Card>
          </>
        )}
      </QueryView>
    </div>
  );
}

export function InvoiceTable({
  invoices,
  action,
}: {
  invoices: Invoice[];
  action?: (invoice: Invoice) => ReactNode;
}) {
  const t = useTranslations('billing');
  const locale = useLocale();
  return (
    <table className="w-full min-w-[32rem] text-sm">
      <thead className="text-xs text-muted-foreground">
        <tr className="border-b">
          <th className="py-2 text-start font-medium">{t('number')}</th>
          <th className="py-2 text-start font-medium">{t('period')}</th>
          <th className="py-2 text-end font-medium">{t('amount')}</th>
          <th className="py-2 text-end font-medium">{t('status')}</th>
          {action ? <th className="py-2" /> : null}
        </tr>
      </thead>
      <tbody className="divide-y">
        {invoices.map((invoice) => (
          <tr key={invoice.id}>
            <td className="tabular py-2.5 font-medium">{invoice.number}</td>
            <td className="py-2.5">{formatPeriod(invoice.periodStart, locale)}</td>
            <td className="tabular py-2.5 text-end">{formatAed(invoice.amountAed, locale)}</td>
            <td className="py-2.5 text-end">
              <Badge tone={INVOICE_TONES[invoice.status]}>
                {t(`invoiceStatus.${invoice.status}`)}
              </Badge>
              {invoice.paidAt ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDate(invoice.paidAt, locale)}
                </p>
              ) : null}
            </td>
            {action ? <td className="py-2.5 text-end">{action(invoice)}</td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
