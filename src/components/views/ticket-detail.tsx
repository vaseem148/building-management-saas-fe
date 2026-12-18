'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  BotIcon,
  CameraIcon,
  CircleDotIcon,
  ImageIcon,
  Loader2Icon,
  LockIcon,
  RepeatIcon,
  SendIcon,
  StarIcon,
  UsersIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, LoadingBlock, QueryView } from '@/components/states';
import {
  CATEGORIES,
  PRIORITIES,
  PriorityBadge,
  SlaBadge,
  StatusBadge,
  TriageSourceBadge,
} from '@/components/tickets/chips';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { Link } from '@/i18n/navigation';
import { ApiError, api } from '@/lib/api/client';
import type {
  Action,
  Category,
  Priority,
  Role,
  Status,
  TechnicianOption,
  TicketDetail,
  TicketEvent,
} from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-provider';
import { formatDate, formatDateTime, formatRelative, initials } from '@/lib/format';
import { useNow } from '@/lib/hooks/use-now';
import { homeFor, isManager } from '@/lib/roles';
import { cn } from '@/lib/utils';

const ACTION_VARIANTS: Partial<
  Record<Action, 'success' | 'outline' | 'destructive' | 'secondary'>
> = {
  resolve: 'success',
  close: 'success',
  reopen: 'outline',
  hold: 'secondary',
  unassign: 'outline',
  cancel: 'destructive',
};

/** Actions that ask for an optional note first. */
const NOTE_ACTIONS: readonly Action[] = ['hold', 'resolve', 'reopen', 'cancel', 'unassign'];

export function TicketDetailView({ id }: { id: string }) {
  const t = useTranslations('ticket');
  const auth = useAuth();
  const role: Role = auth.status === 'authenticated' ? auth.user.role : 'resident';
  const query = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => api<TicketDetail>(`/tickets/${id}`),
  });
  const backHref = isManager(role) ? '/manage/tickets' : homeFor(role);

  return (
    <div className="space-y-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4 rtl:rotate-180" aria-hidden />
        {t('back')}
      </Link>
      <QueryView query={query} loading={<LoadingBlock rows={6} />}>
        {(ticket) => <TicketBody ticket={ticket} role={role} />}
      </QueryView>
    </div>
  );
}

function TicketBody({ ticket, role }: { ticket: TicketDetail; role: Role }) {
  const t = useTranslations('ticket');
  const tt = useTranslations('tickets');
  const locale = useLocale();
  const now = useNow();
  const staff = role !== 'resident';
  const summary = locale === 'ar' ? ticket.summaryAr : ticket.summaryEn;

  return (
    <>
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm text-muted-foreground">#{ticket.number}</span>
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
          <SlaBadge ticket={ticket} now={now} />
          {ticket.followersCount > 0 ? (
            <Badge>
              <UsersIcon className="size-3" aria-hidden />
              {tt('followers', { count: ticket.followersCount })}
            </Badge>
          ) : null}
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-balance" dir="auto">
          {ticket.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {ticket.locationLabel} · {ticket.towerName} ·{' '}
          {t('reportedBy', { name: ticket.reporter?.name ?? '—' })}
        </p>
        {ticket.recurringFlag ? (
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
            <RepeatIcon className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {t('recurringWarning')}
          </div>
        ) : null}
        {ticket.isFollowing && role === 'resident' ? (
          <p className="text-sm text-primary">{t('follow')}</p>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('description')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="leading-relaxed whitespace-pre-wrap" dir="auto">
                {ticket.description}
              </p>
              {summary ? (
                <div className="rounded-lg bg-muted/60 p-3">
                  <div className="mb-1.5 flex items-center gap-2">
                    <BotIcon className="size-4 text-primary" aria-hidden />
                    <span className="text-xs font-semibold">{t('summary')}</span>
                    <TriageSourceBadge source={ticket.triageSource} />
                  </div>
                  <p className="text-sm">{summary}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>
          <PhotosCard ticket={ticket} />
          <CommentsCard ticket={ticket} staff={staff} />
          <TimelineCard events={ticket.events} />
        </div>

        <aside className="space-y-6">
          {ticket.allowedActions.length > 0 ? <ActionsCard ticket={ticket} /> : null}
          <Card>
            <CardContent className="pt-5">
              <dl className="grid grid-cols-1 gap-3 text-sm">
                <Detail label={t('tower')} value={ticket.towerName} />
                <Detail label={t('location')} value={ticket.locationLabel} />
                <Detail label={t('reporter')} value={ticket.reporter?.name ?? '—'} />
                <Detail label={t('assignee')} value={ticket.assignee?.name ?? tt('unassigned')} />
                <Detail label={t('created')} value={formatDateTime(ticket.createdAt, locale)} />
                <Detail
                  label={t('due')}
                  value={
                    <span className="flex flex-wrap items-center justify-end gap-2">
                      {formatDateTime(ticket.slaDueAt, locale)}
                      <SlaBadge ticket={ticket} now={now} />
                    </span>
                  }
                />
                {ticket.preferredDate ? (
                  <Detail
                    label={t('preferred')}
                    value={`${formatDate(ticket.preferredDate, locale)}${ticket.preferredWindow ? ` · ${ticket.preferredWindow}` : ''}`}
                  />
                ) : null}
                {ticket.rating ? (
                  <Detail
                    label={t('rating')}
                    value={
                      <span className="inline-flex items-center gap-1">
                        <StarIcon className="size-4 fill-warning text-warning" aria-hidden />
                        {t('rated', { rating: ticket.rating })}
                      </span>
                    }
                  />
                ) : null}
              </dl>
            </CardContent>
          </Card>
          <TriageCard ticket={ticket} canOverride={isManager(role)} />
        </aside>
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-end font-medium">{value}</dd>
    </div>
  );
}

function useTicketUpdate(ticketId: string) {
  const queryClient = useQueryClient();
  return (ticket: TicketDetail) => {
    queryClient.setQueryData(['ticket', ticketId], ticket);
    void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function ActionsCard({ ticket }: { ticket: TicketDetail }) {
  const ta = useTranslations('actions');
  const t = useTranslations('ticket');
  const tc = useTranslations('common');
  const update = useTicketUpdate(ticket.id);
  const [dialog, setDialog] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [rating, setRating] = useState(5);
  const [technicianId, setTechnicianId] = useState('');

  const technicians = useQuery({
    queryKey: ['ticket', ticket.id, 'technicians'],
    queryFn: () => api<TechnicianOption[]>(`/tickets/${ticket.id}/technicians`),
    enabled: dialog === 'assign',
  });

  const transition = useMutation({
    mutationFn: (body: {
      action: Action;
      note?: string;
      rating?: number;
      ratingComment?: string;
      technicianId?: string;
    }) => api<TicketDetail>(`/tickets/${ticket.id}/transitions`, { method: 'POST', body }),
    onSuccess: (next) => {
      update(next);
      setDialog(null);
      setNote('');
      toast.success(t('updated'));
    },
    onError: (error) => toast.error(errorMessage(error, t('updated'))),
  });

  function run(action: Action) {
    if (action === 'assign' || action === 'close' || NOTE_ACTIONS.includes(action)) {
      setDialog(action);
      return;
    }
    transition.mutate({ action });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!dialog) return;
    if (dialog === 'assign') {
      if (technicianId) transition.mutate({ action: 'assign', technicianId });
      return;
    }
    if (dialog === 'close') {
      transition.mutate({ action: 'close', rating, ratingComment: note || undefined });
      return;
    }
    transition.mutate({ action: dialog, note: note || undefined });
  }

  return (
    <Card>
      <CardContent className="grid grid-cols-1 gap-2 pt-5">
        {ticket.allowedActions.map((action) => (
          <Button
            key={action}
            variant={ACTION_VARIANTS[action] ?? 'default'}
            disabled={transition.isPending}
            onClick={() => run(action)}
          >
            {transition.isPending && transition.variables?.action === action ? (
              <Loader2Icon className="animate-spin" aria-hidden />
            ) : null}
            {ta(action)}
          </Button>
        ))}
      </CardContent>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent closeLabel={tc('close')}>
          <form onSubmit={submit} className="grid grid-cols-1 gap-5">
            <DialogHeader>
              <DialogTitle>{dialog ? ta(dialog) : ''}</DialogTitle>
              <DialogDescription>
                #{ticket.number} · {ticket.title}
              </DialogDescription>
            </DialogHeader>

            {dialog === 'assign' ? (
              <fieldset className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto">
                <legend className="mb-2 text-sm font-medium">{t('chooseTechnician')}</legend>
                {technicians.isPending ? <LoadingBlock rows={3} /> : null}
                {technicians.isError ? (
                  <ErrorState onRetry={() => void technicians.refetch()} />
                ) : null}
                {technicians.data?.map((tech) => (
                  <label
                    key={tech.id}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5',
                    )}
                  >
                    <input
                      type="radio"
                      name="technician"
                      value={tech.id}
                      checked={technicianId === tech.id}
                      onChange={() => setTechnicianId(tech.id)}
                      className="accent-[var(--primary)]"
                    />
                    <span className="grid size-8 grid-cols-1 place-items-center rounded-full bg-muted text-xs font-semibold">
                      {initials(tech.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{tech.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t('openJobs', { count: tech.openJobs })}
                      </span>
                    </span>
                    {tech.matchesCategory ? <Badge tone="success">{t('matches')}</Badge> : null}
                  </label>
                ))}
              </fieldset>
            ) : null}

            {dialog === 'close' ? (
              <div className="grid grid-cols-1 gap-3">
                <p className="text-sm font-medium">{t('rating')}</p>
                <div className="flex gap-1" role="radiogroup" aria-label={t('rating')}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={String(value)}
                      onClick={() => setRating(value)}
                      className="cursor-pointer rounded-md p-1 hover:bg-muted"
                    >
                      <StarIcon
                        className={cn(
                          'size-7',
                          value <= rating ? 'fill-warning text-warning' : 'text-muted-foreground',
                        )}
                        aria-hidden
                      />
                    </button>
                  ))}
                </div>
                <Textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t('ratingComment')}
                  rows={3}
                />
              </div>
            ) : null}

            {dialog && NOTE_ACTIONS.includes(dialog) ? (
              <Textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t('notePlaceholder')}
                rows={3}
              />
            ) : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                {tc('cancel')}
              </Button>
              <Button
                type="submit"
                variant={dialog ? (ACTION_VARIANTS[dialog] ?? 'default') : 'default'}
                disabled={transition.isPending || (dialog === 'assign' && !technicianId)}
              >
                {transition.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
                {dialog ? ta(dialog) : ''}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function TriageCard({ ticket, canOverride }: { ticket: TicketDetail; canOverride: boolean }) {
  const t = useTranslations('ticket');
  const tcat = useTranslations('category');
  const tp = useTranslations('priority');
  const tc = useTranslations('common');
  const update = useTicketUpdate(ticket.id);
  const [category, setCategory] = useState<Category>(ticket.category);
  const [priority, setPriority] = useState<Priority>(ticket.priority);
  const override = useMutation({
    mutationFn: () =>
      api<TicketDetail>(`/tickets/${ticket.id}/triage`, {
        method: 'PATCH',
        body: { category, priority },
      }),
    onSuccess: (next) => {
      update(next);
      toast.success(t('overrideSaved'));
    },
    onError: (error) => toast.error(errorMessage(error, t('overrideSaved'))),
  });
  const changed = category !== ticket.category || priority !== ticket.priority;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BotIcon className="size-4 text-primary" aria-hidden />
          {t('triage')}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={ticket.triageSource === 'ai' ? 'violet' : 'neutral'}>
            {t(`triageSource.${ticket.triageSource === 'ai' ? 'ai' : 'rules'}`)}
          </Badge>
          {ticket.aiConfidence !== null ? (
            <Badge>{t('confidence', { value: Math.round(ticket.aiConfidence * 100) })}</Badge>
          ) : null}
          {ticket.triageOverridden ? <Badge tone="warning">{t('overridden')}</Badge> : null}
        </div>
        {ticket.aiCategory || ticket.aiPriority ? (
          <p className="text-muted-foreground">
            {ticket.aiCategory ? tcat(ticket.aiCategory) : ''}
            {ticket.aiPriority ? ` · ${tp(ticket.aiPriority)}` : ''}
          </p>
        ) : null}
        {canOverride && ticket.status !== 'closed' ? (
          <form
            className="grid grid-cols-1 gap-2 border-t pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              override.mutate();
            }}
          >
            <p className="font-medium">{t('override')}</p>
            <NativeSelect
              aria-label={tcat(category)}
              className="h-9 text-sm"
              value={category}
              onChange={(event) => setCategory(event.target.value as Category)}
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {tcat(item)}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label={tp(priority)}
              className="h-9 text-sm"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority)}
            >
              {PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {tp(item)}
                </option>
              ))}
            </NativeSelect>
            <Button type="submit" size="sm" disabled={!changed || override.isPending}>
              {override.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              {tc('save')}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PhotosCard({ ticket }: { ticket: TicketDetail }) {
  const t = useTranslations('ticket');
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api(`/tickets/${ticket.id}/attachments`, { method: 'POST', body: form });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id] });
      toast.success(t('photoAdded'));
    },
    onError: (error) => toast.error(errorMessage(error, t('addPhoto'))),
  });
  const images = ticket.attachments.filter((item) => item.contentType.startsWith('image/'));
  const closed = ticket.status === 'closed';

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>{t('photos')}</CardTitle>
        {!closed ? (
          <>
            <input
              ref={input}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload.mutate(file);
                event.target.value = '';
              }}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => input.current?.click()}
            >
              {upload.isPending ? (
                <Loader2Icon className="animate-spin" aria-hidden />
              ) : (
                <CameraIcon aria-hidden />
              )}
              {t('addPhoto')}
            </Button>
          </>
        ) : null}
      </CardHeader>
      <CardContent>
        {images.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ImageIcon className="size-4" aria-hidden />—
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {images.map((image) => (
              <a
                key={image.id}
                href={image.url}
                target="_blank"
                rel="noreferrer"
                className="aspect-square overflow-hidden rounded-lg border bg-muted"
              >
                {/* Signed, short-lived URLs served by the API: next/image cannot cache them. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.filename} className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function CommentsCard({ ticket, staff }: { ticket: TicketDetail; staff: boolean }) {
  const t = useTranslations('ticket');
  const tr = useTranslations('roles');
  const locale = useLocale();
  const update = useTicketUpdate(ticket.id);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const comment = useMutation({
    mutationFn: () =>
      api<TicketDetail>(`/tickets/${ticket.id}/comments`, {
        method: 'POST',
        body: { body: body.trim(), internal },
      }),
    onSuccess: (next) => {
      update(next);
      setBody('');
      setInternal(false);
    },
    onError: (error) => toast.error(errorMessage(error, t('send'))),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('comments')}</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        {ticket.comments.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noComments')}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3">
            {ticket.comments.map((item) => (
              <li
                key={item.id}
                className={cn(
                  'rounded-lg border p-3',
                  item.internal && 'border-warning/40 bg-warning/5',
                )}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold">{item.author?.name ?? '—'}</span>
                  {item.author ? (
                    <span className="text-muted-foreground">{tr(item.author.role)}</span>
                  ) : null}
                  {item.internal ? (
                    <Badge tone="warning">
                      <LockIcon className="size-3" aria-hidden />
                      {t('internalBadge')}
                    </Badge>
                  ) : null}
                  <span className="ms-auto text-muted-foreground">
                    {formatRelative(item.createdAt, locale)}
                  </span>
                </div>
                <p className="text-sm whitespace-pre-wrap" dir="auto">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        )}
        {ticket.status !== 'closed' ? (
          <form
            className="grid grid-cols-1 gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (body.trim()) comment.mutate();
            }}
          >
            <Textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder={t('commentPlaceholder')}
              rows={3}
              dir="auto"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {staff ? (
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={internal}
                    onChange={(event) => setInternal(event.target.checked)}
                    className="size-4 accent-[var(--warning)]"
                  />
                  {t('internal')}
                </label>
              ) : (
                <span />
              )}
              <Button type="submit" size="sm" disabled={!body.trim() || comment.isPending}>
                {comment.isPending ? (
                  <Loader2Icon className="animate-spin" aria-hidden />
                ) : (
                  <SendIcon className="rtl:-scale-x-100" aria-hidden />
                )}
                {t('send')}
              </Button>
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

function useEventLabel() {
  const t = useTranslations('ticket');
  const ts = useTranslations('status');
  const tcat = useTranslations('category');
  const tp = useTranslations('priority');
  return (event: TicketEvent): { title: string; detail?: string } => {
    const data = event.data as Record<string, unknown>;
    const text = (key: string) =>
      typeof data[key] === 'string' ? (data[key] as string) : undefined;
    switch (event.type) {
      case 'created':
        return { title: t('event.created'), detail: text('location') };
      case 'triaged': {
        const category = text('category') as Category | undefined;
        const priority = text('priority') as Priority | undefined;
        return {
          title: t('event.triaged', {
            category: category ? tcat(category) : '',
            priority: priority ? tp(priority) : '',
          }),
          detail: text('source') === 'ai' ? t('triageSource.ai') : t('triageSource.rules'),
        };
      }
      case 'status_changed': {
        const technician = data.technician as { name?: string } | undefined;
        const note = text('note') ?? text('reason');
        if (text('action') === 'assign' && technician?.name) {
          return {
            title: t(data.auto ? 'event.auto' : 'event.assigned', { name: technician.name }),
            detail: note,
          };
        }
        const to = text('to') as Status | undefined;
        return { title: t('event.status_changed', { to: to ? ts(to) : '' }), detail: note };
      }
      case 'escalated':
        return { title: t('escalation', { level: String(data.level ?? 1) }) };
      case 'possible_duplicates': {
        const numbers = Array.isArray(data.numbers) ? data.numbers : [];
        return {
          title: t('event.possible_duplicates', {
            numbers: numbers.map((value) => `#${String(value)}`).join(', '),
          }),
        };
      }
      case 'auto_assign_skipped':
        return { title: t('event.auto_assign_skipped'), detail: text('reason') };
      case 'joined':
      case 'comment':
      case 'photo_added':
      case 'triage_overridden':
      case 'sla_breached':
      case 'recurring_fault':
        return { title: t(`event.${event.type}`) };
      default:
        return { title: event.type };
    }
  };
}

const EVENT_TONES: Record<string, string> = {
  sla_breached: 'bg-destructive',
  escalated: 'bg-destructive',
  recurring_fault: 'bg-warning',
  possible_duplicates: 'bg-chart-2',
  triaged: 'bg-chart-2',
  created: 'bg-primary',
};

function TimelineCard({ events }: { events: TicketEvent[] }) {
  const t = useTranslations('ticket');
  const locale = useLocale();
  const label = useEventLabel();
  const sorted = [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('timeline')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="relative grid grid-cols-1 gap-5 border-s ps-6">
          {sorted.map((event) => {
            const { title, detail } = label(event);
            return (
              <li key={event.id} className="relative">
                <span
                  className={cn(
                    'absolute -start-[1.85rem] top-1 grid size-3 grid-cols-1 place-items-center rounded-full ring-4 ring-card',
                    EVENT_TONES[event.type] ?? 'bg-muted-foreground/50',
                  )}
                  aria-hidden
                />
                <p className="text-sm font-medium">{title}</p>
                {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CircleDotIcon className="size-3" aria-hidden />
                  {event.actor?.name ?? t('event.system')} ·{' '}
                  {formatDateTime(event.createdAt, locale)}
                </p>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
