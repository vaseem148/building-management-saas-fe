'use client';

import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { BotIcon, Building2Icon, HomeIcon, Loader2Icon, SendIcon, UsersIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/states';
import {
  CategoryLabel,
  PriorityBadge,
  StatusBadge,
  TriageSourceBadge,
} from '@/components/tickets/chips';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { useRouter } from '@/i18n/navigation';
import { ApiError, api } from '@/lib/api/client';
import type { TicketCreated, TicketDetail, TicketPreview } from '@/lib/api/types';
import { useMe } from '@/lib/auth/auth-provider';
import { formatRelative } from '@/lib/format';
import { useDebounced } from '@/lib/hooks/use-debounced';
import { cn } from '@/lib/utils';

type VisitWindow = 'morning' | 'afternoon' | 'evening' | 'anytime';
const WINDOWS: readonly VisitWindow[] = ['morning', 'afternoon', 'evening', 'anytime'];
const MIN_DESCRIPTION = 10;

export function ReportView() {
  const t = useTranslations('report');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const me = useMe();
  const units = me.data?.units ?? [];

  const [locationType, setLocationType] = useState<'unit' | 'common_area'>('unit');
  const [unitId, setUnitId] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [description, setDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredWindow, setPreferredWindow] = useState<VisitWindow | ''>('');

  const unit = units.find((item) => item.id === unitId) ?? units[0];
  const location =
    locationType === 'unit'
      ? { locationType, unitId: unit?.id }
      : { locationType, towerId: unit?.towerId, areaLabel: areaLabel.trim() || undefined };

  const draft = useDebounced({ ...location, description: description.trim() }, 600);
  const preview = useQuery({
    queryKey: ['ticket-preview', draft],
    queryFn: ({ signal }) =>
      api<TicketPreview>('/tickets/preview', { method: 'POST', body: draft, signal }),
    enabled: draft.description.length >= MIN_DESCRIPTION && Boolean(unit),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const create = useMutation({
    mutationFn: () =>
      api<TicketCreated>('/tickets', {
        method: 'POST',
        body: {
          ...location,
          description: description.trim(),
          preferredDate: preferredDate || undefined,
          preferredWindow: preferredWindow || undefined,
        },
      }),
    onSuccess: ({ ticket }) => {
      toast.success(t('submitted', { number: ticket.number }));
      router.push(`/tickets/${ticket.id}`);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });

  const join = useMutation({
    mutationFn: (id: string) => api<TicketDetail>(`/tickets/${id}/join`, { method: 'POST' }),
    onSuccess: (ticket) => {
      toast.success(t('joined', { number: ticket.number }));
      router.push(`/tickets/${ticket.id}`);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (description.trim().length < MIN_DESCRIPTION) {
      toast.error(t('tooShort'));
      return;
    }
    create.mutate();
  }

  const triage = preview.data?.triage;
  const similar = preview.data?.similar ?? [];
  const showPreview = description.trim().length >= MIN_DESCRIPTION;
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form
          onSubmit={submit}
          className="grid grid-cols-1 content-start gap-5 rounded-2xl border bg-card p-5 shadow-xs"
        >
          <fieldset className="grid grid-cols-1 gap-2">
            <legend className="mb-2 text-sm font-medium">{t('where')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'unit', label: t('myUnit'), icon: HomeIcon },
                  { value: 'common_area', label: t('commonArea'), icon: Building2Icon },
                ] as const
              ).map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors',
                    locationType === option.value && 'border-primary bg-primary/5 text-primary',
                  )}
                >
                  <input
                    type="radio"
                    name="location"
                    className="sr-only"
                    checked={locationType === option.value}
                    onChange={() => setLocationType(option.value)}
                  />
                  <option.icon className="size-4" aria-hidden />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          {units.length > 1 ? (
            <Field label={t('unit')} htmlFor="report-unit">
              <NativeSelect
                id="report-unit"
                value={unit?.id ?? ''}
                onChange={(event) => setUnitId(event.target.value)}
              >
                {units.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.number} · {locale === 'ar' ? item.towerNameAr : item.towerName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}

          {locationType === 'common_area' ? (
            <Field label={t('area')} htmlFor="report-area">
              <Input
                id="report-area"
                value={areaLabel}
                onChange={(event) => setAreaLabel(event.target.value)}
                placeholder={t('areaPlaceholder')}
                dir="auto"
              />
            </Field>
          ) : null}

          <Field label={t('description')} htmlFor="report-description">
            <Textarea
              id="report-description"
              rows={5}
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={t('descriptionPlaceholder')}
              dir="auto"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={`${t('preferredDate')} (${tc('optional')})`} htmlFor="report-date">
              <Input
                id="report-date"
                type="date"
                min={today}
                value={preferredDate}
                onChange={(event) => setPreferredDate(event.target.value)}
              />
            </Field>
            <Field label={t('preferredWindow')} htmlFor="report-window">
              <NativeSelect
                id="report-window"
                value={preferredWindow}
                onChange={(event) => setPreferredWindow(event.target.value as VisitWindow | '')}
              >
                <option value="">—</option>
                {WINDOWS.map((item) => (
                  <option key={item} value={item}>
                    {t(`window.${item}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <Button type="submit" size="lg" disabled={create.isPending}>
            {create.isPending ? (
              <Loader2Icon className="animate-spin" aria-hidden />
            ) : (
              <SendIcon className="rtl:-scale-x-100" aria-hidden />
            )}
            {t('submit')}
          </Button>
        </form>

        <aside className="space-y-4" aria-live="polite">
          <Card className={cn(!showPreview && 'opacity-60')}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BotIcon className="size-4 text-primary" aria-hidden />
                {t('triageTitle')}
                {preview.isFetching ? (
                  <Loader2Icon
                    className="ms-auto size-4 animate-spin text-muted-foreground"
                    aria-hidden
                  />
                ) : null}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 text-sm">
              {showPreview && triage ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryLabel category={triage.category} className="font-medium" />
                    <PriorityBadge priority={triage.priority} />
                  </div>
                  <p>{locale === 'ar' ? triage.summaryAr : triage.summaryEn}</p>
                  <div className="flex items-center gap-2">
                    <TriageSourceBadge source={triage.source} />
                    <span className="text-xs text-muted-foreground">
                      {Math.round(triage.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('triageNote')}</p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  {showPreview ? t('analyzing') : t('tooShort')}
                </p>
              )}
            </CardContent>
          </Card>

          {showPreview && similar.length > 0 ? (
            <Card className="border-primary/40">
              <CardHeader>
                <div className="grid gap-1">
                  <CardTitle>{t('similarTitle')}</CardTitle>
                  <p className="text-sm text-muted-foreground">{t('similarHint')}</p>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="grid grid-cols-1 gap-3">
                  {similar.map((item) => (
                    <li key={item.id} className="rounded-xl border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium">
                          <span className="tabular text-muted-foreground">#{item.number} </span>
                          {locale === 'ar'
                            ? (item.summaryAr ?? item.title)
                            : (item.summaryEn ?? item.title)}
                        </p>
                        <Badge tone="primary">
                          {t('match', { value: Math.round(item.similarity * 100) })}
                        </Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <StatusBadge status={item.status} />
                        <span>{item.locationLabel}</span>
                        <span>{formatRelative(item.createdAt, locale)}</span>
                        {item.followers > 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <UsersIcon className="size-3" aria-hidden />
                            {item.followers}
                          </span>
                        ) : null}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3 w-full"
                        disabled={join.isPending}
                        onClick={() => join.mutate(item.id)}
                      >
                        {t('join')}
                      </Button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
