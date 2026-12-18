'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, RepeatIcon, SearchIcon, UsersIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { EmptyState, LoadingBlock, PageHeader, QueryView } from '@/components/states';
import {
  CATEGORIES,
  CategoryLabel,
  PRIORITIES,
  PriorityBadge,
  SlaBadge,
  STATUSES,
  StatusBadge,
  TriageSourceBadge,
} from '@/components/tickets/chips';
import { Button } from '@/components/ui/button';
import { Input, NativeSelect } from '@/components/ui/input';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api/client';
import type { Category, Priority, TicketPage } from '@/lib/api/types';
import { formatNumber, formatRelative } from '@/lib/format';
import { useDebounced } from '@/lib/hooks/use-debounced';
import { useNow } from '@/lib/hooks/use-now';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';

const PAGE_SIZE = 25;

export function TicketsTableView() {
  const t = useTranslations('tickets');
  const tc = useTranslations('common');
  const ts = useTranslations('status');
  const tcat = useTranslations('category');
  const tp = useTranslations('priority');
  const locale = useLocale();
  const router = useRouter();
  const now = useNow();
  const { towerId } = useTowerScope();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [category, setCategory] = useState<Category | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [breached, setBreached] = useState(false);
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim(), 350);

  const filters = {
    towerId,
    q,
    category,
    priority,
    breached: breached || undefined,
    active: status === 'active' ? true : undefined,
    status: status && status !== 'active' ? status : undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: ['tickets', 'table', filters],
    queryFn: () => api<TicketPage>('/tickets', { query: filters }),
    placeholderData: keepPreviousData,
  });

  const resetPage =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  return (
    <div className="space-y-5">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
        <div className="relative min-w-56 flex-1">
          <SearchIcon
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => resetPage(setSearch)(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={tc('search')}
            className="h-9 ps-9"
          />
        </div>
        <NativeSelect
          aria-label={t('filters.status')}
          className="h-9 w-auto text-sm"
          value={status}
          onChange={(event) => resetPage(setStatus)(event.target.value)}
        >
          <option value="active">{t('filters.active')}</option>
          <option value="">{t('filters.anyStatus')}</option>
          {STATUSES.map((item) => (
            <option key={item} value={item}>
              {ts(item)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t('filters.category')}
          className="h-9 w-auto text-sm"
          value={category}
          onChange={(event) => resetPage(setCategory)(event.target.value as Category | '')}
        >
          <option value="">{t('filters.anyCategory')}</option>
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {tcat(item)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t('filters.priority')}
          className="h-9 w-auto text-sm"
          value={priority}
          onChange={(event) => resetPage(setPriority)(event.target.value as Priority | '')}
        >
          <option value="">{t('filters.anyPriority')}</option>
          {PRIORITIES.map((item) => (
            <option key={item} value={item}>
              {tp(item)}
            </option>
          ))}
        </NativeSelect>
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--destructive)]"
            checked={breached}
            onChange={(event) => resetPage(setBreached)(event.target.checked)}
          />
          {t('filters.breached')}
        </label>
      </div>

      <QueryView query={query} loading={<LoadingBlock rows={10} />}>
        {(data) =>
          data.items.length === 0 ? (
            <EmptyState title={t('empty')} />
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[64rem] text-sm">
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 text-start font-medium">{t('columns.ticket')}</th>
                      <th className="px-3 py-2.5 text-start font-medium">
                        {t('columns.location')}
                      </th>
                      <th className="px-3 py-2.5 text-start font-medium">
                        {t('columns.category')}
                      </th>
                      <th className="px-3 py-2.5 text-start font-medium">
                        {t('columns.priority')}
                      </th>
                      <th className="px-3 py-2.5 text-start font-medium">{t('columns.status')}</th>
                      <th className="px-3 py-2.5 text-start font-medium">{t('columns.sla')}</th>
                      <th className="px-3 py-2.5 text-start font-medium">
                        {t('columns.assignee')}
                      </th>
                      <th className="px-4 py-2.5 text-end font-medium">{t('columns.created')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.items.map((ticket) => (
                      <tr
                        key={ticket.id}
                        tabIndex={0}
                        onClick={() => router.push(`/tickets/${ticket.id}`)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') router.push(`/tickets/${ticket.id}`);
                        }}
                        className="cursor-pointer transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:outline-none"
                      >
                        <td className="max-w-[22rem] px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="tabular text-xs text-muted-foreground">
                              #{ticket.number}
                            </span>
                            <span className="truncate font-medium" dir="auto">
                              {ticket.title}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <TriageSourceBadge source={ticket.triageSource} />
                            {ticket.recurringFlag ? (
                              <span className="inline-flex items-center gap-1 text-xs text-warning">
                                <RepeatIcon className="size-3" aria-hidden />
                                {t('recurring')}
                              </span>
                            ) : null}
                            {ticket.followersCount > 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                <UsersIcon className="size-3" aria-hidden />
                                {t('followers', { count: ticket.followersCount })}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="truncate">{ticket.locationLabel}</p>
                          <p className="text-xs text-muted-foreground">{ticket.towerName}</p>
                        </td>
                        <td className="px-3 py-2.5">
                          <CategoryLabel category={ticket.category} />
                        </td>
                        <td className="px-3 py-2.5">
                          <PriorityBadge priority={ticket.priority} />
                        </td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={ticket.status} />
                        </td>
                        <td className="px-3 py-2.5">
                          <SlaBadge ticket={ticket} now={now} />
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {ticket.assignee?.name ?? t('unassigned')}
                        </td>
                        <td className="px-4 py-2.5 text-end text-xs whitespace-nowrap text-muted-foreground">
                          {formatRelative(ticket.createdAt, locale, now)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-3 border-t px-4 py-2.5 text-sm">
                <span className="text-muted-foreground">
                  {tc('total', { count: data.total })} · {formatNumber(data.page, locale)}/
                  {formatNumber(Math.max(1, Math.ceil(data.total / data.pageSize)), locale)}
                </span>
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
    </div>
  );
}
