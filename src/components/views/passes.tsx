'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BanIcon,
  CopyIcon,
  Loader2Icon,
  MessageCircleIcon,
  PlusIcon,
  QrCodeIcon,
  Share2Icon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { QrCode } from '@/components/passes/qr-code';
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
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api/client';
import type { Pass, Purpose } from '@/lib/api/types';
import { useMe } from '@/lib/auth/auth-provider';
import { SITE_URL } from '@/lib/config';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const PURPOSES: readonly Purpose[] = ['guest', 'family', 'delivery', 'contractor', 'ride', 'other'];
const STATUS_TONES: Record<Pass['status'], Tone> = {
  active: 'success',
  used: 'neutral',
  revoked: 'danger',
  expired: 'neutral',
};

/** `datetime-local` value for a Date in the browser's time zone. */
function localInput(date: Date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

function shareUrl(pass: Pass, locale: string) {
  const origin = typeof window === 'undefined' ? SITE_URL : window.location.origin;
  return `${origin}/${locale}${pass.sharePath}`;
}

export function PassesView() {
  const t = useTranslations('passes');
  const tp = useTranslations('purpose');
  const ts = useTranslations('passStatus');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [sharing, setSharing] = useState<Pass | null>(null);

  const query = useQuery({
    queryKey: ['passes', 'mine'],
    queryFn: () => api<Pass[]>('/passes', { query: { limit: 50 } }),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api<Pass>(`/passes/${id}/revoke`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('revoked'));
      void queryClient.invalidateQueries({ queryKey: ['passes'] });
    },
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
      <QueryView query={query} loading={<LoadingBlock rows={4} className="[&>*]:h-28" />}>
        {(passes) =>
          passes.length === 0 ? (
            <EmptyState icon={QrCodeIcon} title={t('empty')} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {passes.map((pass) => (
                <li
                  key={pass.id}
                  className={cn(
                    'flex gap-4 rounded-2xl border bg-card p-4 shadow-xs',
                    pass.status !== 'active' && 'opacity-75',
                  )}
                >
                  <button
                    type="button"
                    className="shrink-0 cursor-pointer"
                    onClick={() => setSharing(pass)}
                    aria-label={t('share')}
                  >
                    <QrCode value={pass.token} label={t('qrAlt')} size={88} className="border" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold">{pass.visitorName}</p>
                      <Badge tone={STATUS_TONES[pass.status]}>{ts(pass.status)}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {tp(pass.purpose)} · {pass.entryType === 'multi' ? t('multi') : t('single')}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(pass.validFrom, locale)} →{' '}
                      {formatDateTime(pass.validUntil, locale)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <code
                        className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold"
                        dir="ltr"
                      >
                        {pass.code}
                      </code>
                      {pass.usedCount > 0 ? (
                        <span className="text-xs text-muted-foreground">
                          {t('used', { count: pass.usedCount })}
                        </span>
                      ) : null}
                    </div>
                    {pass.status === 'active' ? (
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setSharing(pass)}>
                          <Share2Icon aria-hidden />
                          {t('share')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={revoke.isPending}
                          onClick={() => revoke.mutate(pass.id)}
                        >
                          <BanIcon aria-hidden />
                          {t('revoke')}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      <CreatePassDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(pass) => {
          setCreating(false);
          setSharing(pass);
        }}
      />
      <SharePassDialog pass={sharing} onClose={() => setSharing(null)} />
    </div>
  );
}

function CreatePassDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (pass: Pass) => void;
}) {
  const t = useTranslations('passes');
  const tp = useTranslations('purpose');
  const tc = useTranslations('common');
  const tg = useTranslations('gate');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const me = useMe();
  const units = me.data?.units ?? [];
  const [form, setForm] = useState(() => {
    const now = new Date();
    return {
      unitId: '',
      visitorName: '',
      visitorPhone: '',
      purpose: 'guest' as Purpose,
      plate: '',
      validFrom: localInput(now),
      validUntil: localInput(new Date(now.getTime() + 24 * 3600_000)),
      entryType: 'single' as 'single' | 'multi',
    };
  });
  const unitId = form.unitId || units[0]?.id || '';

  const create = useMutation({
    mutationFn: () =>
      api<Pass>('/passes', {
        method: 'POST',
        body: {
          unitId,
          visitorName: form.visitorName.trim(),
          visitorPhone: form.visitorPhone.trim() || null,
          purpose: form.purpose,
          plate: form.plate.trim() || null,
          validFrom: new Date(form.validFrom).toISOString(),
          validUntil: new Date(form.validUntil).toISOString(),
          entryType: form.entryType,
        },
      }),
    onSuccess: (pass) => {
      toast.success(t('created'));
      void queryClient.invalidateQueries({ queryKey: ['passes'] });
      void queryClient.invalidateQueries({ queryKey: ['resident-home'] });
      setForm((current) => ({ ...current, visitorName: '', visitorPhone: '', plate: '' }));
      onCreated(pass);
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
      <DialogContent closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{t('new')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4">
          {units.length > 1 ? (
            <Field label={tg('unit')} htmlFor="pass-unit">
              <NativeSelect id="pass-unit" value={unitId} onChange={set('unitId')}>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.number} · {locale === 'ar' ? unit.towerNameAr : unit.towerName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          <Field label={t('visitorName')} htmlFor="pass-name">
            <Input
              id="pass-name"
              required
              minLength={2}
              value={form.visitorName}
              onChange={set('visitorName')}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={`${t('visitorPhone')} (${tc('optional')})`} htmlFor="pass-phone">
              <Input
                id="pass-phone"
                type="tel"
                dir="ltr"
                value={form.visitorPhone}
                onChange={set('visitorPhone')}
              />
            </Field>
            <Field label={`${t('plate')} (${tc('optional')})`} htmlFor="pass-plate">
              <Input id="pass-plate" dir="ltr" value={form.plate} onChange={set('plate')} />
            </Field>
            <Field label={t('purpose')} htmlFor="pass-purpose">
              <NativeSelect id="pass-purpose" value={form.purpose} onChange={set('purpose')}>
                {PURPOSES.map((item) => (
                  <option key={item} value={item}>
                    {tp(item)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={t('entryType')} htmlFor="pass-entry">
              <NativeSelect id="pass-entry" value={form.entryType} onChange={set('entryType')}>
                <option value="single">{t('single')}</option>
                <option value="multi">{t('multi')}</option>
              </NativeSelect>
            </Field>
            <Field label={t('validFrom')} htmlFor="pass-from">
              <Input
                id="pass-from"
                type="datetime-local"
                required
                value={form.validFrom}
                onChange={set('validFrom')}
              />
            </Field>
            <Field label={t('validUntil')} htmlFor="pass-until">
              <Input
                id="pass-until"
                type="datetime-local"
                required
                value={form.validUntil}
                onChange={set('validUntil')}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={create.isPending || !unitId}>
              {create.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              {t('create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SharePassDialog({ pass, onClose }: { pass: Pass | null; onClose: () => void }) {
  const t = useTranslations('passes');
  const tc = useTranslations('common');
  const locale = useLocale();
  if (!pass) return null;
  const url = shareUrl(pass, locale);
  const text = t('shareText', { tower: pass.towerName, url });
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm" closeLabel={tc('close')}>
        <DialogHeader>
          <DialogTitle>{pass.visitorName}</DialogTitle>
          <DialogDescription>
            {pass.towerName} · {pass.unitNumber}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          <QrCode value={pass.token} label={t('qrAlt')} size={240} className="border shadow-sm" />
          <p className="text-sm text-muted-foreground">{t('code', { code: pass.code })}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-2">
          <code className="min-w-0 flex-1 truncate text-xs" dir="ltr">
            {url}
          </code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(url).then(() => toast.success(tc('copied')));
            }}
          >
            <CopyIcon aria-hidden />
            {tc('copy')}
          </Button>
        </div>
        <DialogFooter>
          <Button asChild variant="success" className="w-full">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircleIcon aria-hidden />
              {t('whatsapp')}
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
