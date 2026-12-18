'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckIcon,
  EyeIcon,
  Loader2Icon,
  MegaphoneIcon,
  PinIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, LoadingBlock, PageHeader, QueryView } from '@/components/states';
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
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api/client';
import type { Notice, NoticeReceipts } from '@/lib/api/types';
import { useAuth } from '@/lib/auth/auth-provider';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';
import { cn } from '@/lib/utils';

type NoticeCategory = Notice['category'];
const NOTICE_CATEGORIES: readonly NoticeCategory[] = ['general', 'maintenance', 'safety', 'event'];
const CATEGORY_TONES: Record<NoticeCategory, Tone> = {
  general: 'neutral',
  maintenance: 'info',
  safety: 'danger',
  event: 'violet',
};

function NoticeText({ notice, clamp }: { notice: Notice; clamp?: boolean }) {
  const locale = useLocale();
  const ar = locale === 'ar';
  return (
    <>
      <h3 className="font-semibold">{ar ? notice.titleAr : notice.titleEn}</h3>
      <p
        className={cn(
          'mt-1 text-sm whitespace-pre-line text-muted-foreground',
          clamp && 'line-clamp-3',
        )}
      >
        {ar ? notice.bodyAr : notice.bodyEn}
      </p>
    </>
  );
}

/** Manager view: publish notices and follow their read receipts. */
export function ManageNoticesView() {
  const t = useTranslations('notices');
  const tc = useTranslations('common');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { towerId } = useTowerScope();
  const [creating, setCreating] = useState(false);
  const [receiptsFor, setReceiptsFor] = useState<Notice | null>(null);

  const query = useQuery({
    queryKey: ['notices', 'manage', towerId],
    queryFn: () => api<Notice[]>('/notices', { query: { towerId } }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api(`/notices/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notices'] }),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon aria-hidden />
            {t('new')}
          </Button>
        }
      />
      <QueryView query={query} loading={<LoadingBlock rows={5} />}>
        {(notices) =>
          notices.length === 0 ? (
            <EmptyState icon={MegaphoneIcon} title={t('empty')} />
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {notices.map((notice) => {
                const read = notice.readCount ?? 0;
                const total = notice.audienceCount ?? 0;
                return (
                  <li
                    key={notice.id}
                    className="flex flex-col rounded-xl border bg-card p-5 shadow-xs"
                  >
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      {notice.pinned ? (
                        <PinIcon className="size-4 text-primary" aria-label={t('pinned')} />
                      ) : null}
                      <Badge tone={CATEGORY_TONES[notice.category]}>
                        {t(`categories.${notice.category}`)}
                      </Badge>
                      <Badge>{notice.towerName ?? t('everyTower')}</Badge>
                      <span className="ms-auto text-xs text-muted-foreground">
                        {formatRelative(notice.publishedAt, locale)}
                      </span>
                    </div>
                    <NoticeText notice={notice} clamp />
                    <div className="mt-auto pt-4">
                      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                        <span>{t('readBy', { read, total })}</span>
                        <span>{notice.authorName}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${total ? (read / total) * 100 : 0}%` }}
                        />
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setReceiptsFor(notice)}>
                          <EyeIcon aria-hidden />
                          {t('receipts')}
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={tc('cancel')}
                          disabled={remove.isPending}
                          onClick={() => remove.mutate(notice.id)}
                        >
                          <Trash2Icon className="text-muted-foreground" aria-hidden />
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryView>
      <CreateNoticeDialog open={creating} onClose={() => setCreating(false)} />
      <ReceiptsDialog notice={receiptsFor} onClose={() => setReceiptsFor(null)} />
    </div>
  );
}

function CreateNoticeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('notices');
  const tc = useTranslations('common');
  const auth = useAuth();
  const queryClient = useQueryClient();
  const { towers, towerId, nameOf } = useTowerScope();
  const orgAdmin = auth.status === 'authenticated' && auth.user.role === 'org_admin';
  const [form, setForm] = useState({
    titleEn: '',
    titleAr: '',
    bodyEn: '',
    bodyAr: '',
    category: 'general' as NoticeCategory,
    towerId: '',
    pinned: false,
  });
  const audience = form.towerId || (orgAdmin ? '' : ((towerId || towers[0]?.id) ?? ''));

  const create = useMutation({
    mutationFn: () =>
      api<Notice>('/notices', {
        method: 'POST',
        body: { ...form, towerId: audience || null },
      }),
    onSuccess: () => {
      toast.success(t('published'));
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      setForm({ ...form, titleEn: '', titleAr: '', bodyEn: '', bodyAr: '', pinned: false });
      onClose();
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : tc('errorTitle')),
  });

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-2xl" closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('new')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('titleEn')} htmlFor="notice-title-en">
              <Input
                id="notice-title-en"
                dir="ltr"
                required
                minLength={3}
                value={form.titleEn}
                onChange={set('titleEn')}
              />
            </Field>
            <Field label={t('titleAr')} htmlFor="notice-title-ar">
              <Input
                id="notice-title-ar"
                dir="rtl"
                lang="ar"
                required
                minLength={3}
                value={form.titleAr}
                onChange={set('titleAr')}
              />
            </Field>
            <Field label={t('bodyEn')} htmlFor="notice-body-en">
              <Textarea
                id="notice-body-en"
                dir="ltr"
                rows={4}
                required
                minLength={3}
                value={form.bodyEn}
                onChange={set('bodyEn')}
              />
            </Field>
            <Field label={t('bodyAr')} htmlFor="notice-body-ar">
              <Textarea
                id="notice-body-ar"
                dir="rtl"
                lang="ar"
                rows={4}
                required
                minLength={3}
                value={form.bodyAr}
                onChange={set('bodyAr')}
              />
            </Field>
            <Field label={t('category')} htmlFor="notice-category">
              <NativeSelect id="notice-category" value={form.category} onChange={set('category')}>
                {NOTICE_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {t(`categories.${item}`)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t('tower')} htmlFor="notice-tower">
              <NativeSelect id="notice-tower" value={audience} onChange={set('towerId')}>
                {orgAdmin ? <option value="">{t('everyTower')}</option> : null}
                {towers.map((tower) => (
                  <option key={tower.id} value={tower.id}>
                    {nameOf(tower)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--primary)]"
              checked={form.pinned}
              onChange={(event) =>
                setForm((current) => ({ ...current, pinned: event.target.checked }))
              }
            />
            {t('pinned')}
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              {t('publish')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptsDialog({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  const t = useTranslations('notices');
  const tc = useTranslations('common');
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['notices', 'receipts', notice?.id],
    queryFn: () => api<NoticeReceipts>(`/notices/${notice?.id}/receipts`),
    enabled: notice !== null,
  });
  return (
    <Dialog open={notice !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('receipts')}</DialogTitle>
          <DialogDescription>
            {notice ? (locale === 'ar' ? notice.titleAr : notice.titleEn) : ''}
          </DialogDescription>
        </DialogHeader>
        <QueryView query={query} loading={<LoadingBlock rows={3} />}>
          {(receipts) => (
            <div className="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto">
              <p className="text-sm font-medium">
                {t('readBy', { read: receipts.readCount, total: receipts.audienceCount })}
              </p>
              <section>
                <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">
                  {t('readers')}
                </h3>
                <ul className="divide-y rounded-lg border">
                  {receipts.readers.map((reader) => (
                    <li
                      key={`${reader.name}-${reader.readAt}`}
                      className="flex items-center gap-3 px-3 py-2 text-sm"
                    >
                      <CheckIcon className="size-4 text-success" aria-hidden />
                      <span className="flex-1">{reader.name}</span>
                      <span className="tabular text-xs text-muted-foreground">
                        {reader.unitNumber}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(reader.readAt, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
              {receipts.notRead.length ? (
                <section>
                  <h3 className="mb-2 text-xs font-semibold text-muted-foreground uppercase">
                    {t('notRead')}
                  </h3>
                  <p className="text-sm text-muted-foreground">{receipts.notRead.join(' · ')}</p>
                </section>
              ) : null}
            </div>
          )}
        </QueryView>
      </DialogContent>
    </Dialog>
  );
}

/** Resident view: notices for my tower, unread first. */
export function ResidentNoticesView() {
  const t = useTranslations('notices');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['notices', 'resident'],
    queryFn: () => api<Notice[]>('/notices'),
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api(`/notices/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notices'] });
      void queryClient.invalidateQueries({ queryKey: ['resident-home'] });
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader title={t('title')} />
      <QueryView query={query} loading={<LoadingBlock rows={4} />}>
        {(notices) =>
          notices.length === 0 ? (
            <EmptyState icon={MegaphoneIcon} title={t('empty')} />
          ) : (
            <ul className="grid grid-cols-1 gap-3">
              {[...notices]
                .sort((a, b) => Number(a.read) - Number(b.read))
                .map((notice) => (
                  <li
                    key={notice.id}
                    className={cn(
                      'rounded-xl border bg-card p-4 shadow-xs',
                      !notice.read && 'border-primary/40 ring-1 ring-primary/20',
                    )}
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      {!notice.read ? <Badge tone="primary">{t('unread')}</Badge> : null}
                      <Badge tone={CATEGORY_TONES[notice.category]}>
                        {t(`categories.${notice.category}`)}
                      </Badge>
                      <span className="ms-auto text-xs text-muted-foreground">
                        {formatRelative(notice.publishedAt, locale)}
                      </span>
                    </div>
                    <NoticeText notice={notice} />
                    {!notice.read ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3"
                        disabled={markRead.isPending}
                        onClick={() => markRead.mutate(notice.id)}
                      >
                        <CheckIcon aria-hidden />
                        {t('markRead')}
                      </Button>
                    ) : null}
                  </li>
                ))}
            </ul>
          )
        }
      </QueryView>
    </div>
  );
}
