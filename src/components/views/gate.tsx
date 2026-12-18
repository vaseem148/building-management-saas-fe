'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CameraIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  CloudOffIcon,
  DatabaseIcon,
  Loader2Icon,
  LogOutIcon,
  RefreshCwIcon,
  ScanLineIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  WifiIcon,
  WifiOffIcon,
  XCircleIcon,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { LoadingBlock, QueryView } from '@/components/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { ApiError, api } from '@/lib/api/client';
import type {
  CheckInResult,
  GateBundle,
  GateEvent,
  GateResult,
  GateUnit,
  PublicPass,
  Purpose,
  SyncResult,
  Visit,
} from '@/lib/api/types';
import { formatRelative, formatTime } from '@/lib/format';
import { useDebounced } from '@/lib/hooks/use-debounced';
import { useOnline } from '@/lib/hooks/use-online';
import { useTowerScope } from '@/lib/hooks/use-tower-scope';
import {
  clearUsedOffline,
  enqueueScan,
  loadBundle,
  markUsedOffline,
  queuedScans,
  removeScans,
  saveBundle,
  usedOffline,
} from '@/lib/passes/offline-store';
import {
  decideOffline,
  looksLikeToken,
  type PassClaims,
  verifyPassToken,
} from '@/lib/passes/verify';
import { cn } from '@/lib/utils';
import { RESULT_TONES } from './visitors';

interface Outcome {
  result: GateResult;
  visitorName?: string | null;
  unitNumber?: string | null;
  hostName?: string | null;
  offline: boolean;
  flagged?: boolean;
}

/** What the guard typed or scanned: a signed token, a share link or a short code. */
type Entry = { token: string } | { slug: string } | { code: string };

function parseEntry(raw: string): Entry {
  const value = raw.trim();
  if (looksLikeToken(value)) return { token: value };
  const link = /\/p\/([A-Za-z0-9_-]+)\/?$/.exec(value);
  if (link?.[1]) return { slug: link[1] };
  return { code: value.toUpperCase() };
}

const PURPOSES: readonly Purpose[] = ['guest', 'family', 'delivery', 'contractor', 'ride', 'other'];

type Detector = { detect(source: CanvasImageSource): Promise<Array<{ rawValue: string }>> };
type DetectorConstructor = new (options: { formats: string[] }) => Detector;

/**
 * The guard's tablet. Online, every scan is checked by the API. Offline, the pass signature is
 * verified on the device against the cached tower bundle, the scan is queued in IndexedDB, and
 * the queue syncs as soon as the network returns; the server has the final say on conflicts.
 */
export function GateView() {
  const t = useTranslations('gate');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { towers, nameOf } = useTowerScope();
  const [picked, setPicked] = useState('');
  const towerId = picked || towers[0]?.id || '';
  const browserOnline = useOnline();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const online = browserOnline && !simulateOffline;

  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
  }, []);

  const bundle = useQuery({
    queryKey: ['gate', 'bundle', towerId, online],
    queryFn: async () => {
      if (online) {
        try {
          const fresh = await api<GateBundle>(`/gate/${towerId}/bundle`);
          await saveBundle(fresh);
          return fresh;
        } catch {
          // Fall back to the copy cached on this tablet.
        }
      }
      return loadBundle(towerId);
    },
    enabled: Boolean(towerId),
    networkMode: 'always',
    refetchInterval: online ? 5 * 60_000 : false,
  });

  // Scans made offline, persisted in IndexedDB until the server has them.
  const queueQuery = useQuery({
    queryKey: ['gate-queue', towerId],
    queryFn: () => queuedScans(towerId),
    enabled: Boolean(towerId),
    networkMode: 'always',
  });
  const queue = queueQuery.data ?? [];
  const refreshQueue = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ['gate-queue', towerId] }),
    [queryClient, towerId],
  );

  const { mutate: runSync, isPending: syncing } = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const scans = await queuedScans(towerId);
      if (!scans.length) return null;
      const result = await api<SyncResult>('/gate/sync', {
        method: 'POST',
        body: {
          towerId,
          events: scans.map(({ clientEventId, token, code, scannedAt, offlineResult }) => ({
            clientEventId,
            token,
            code,
            scannedAt,
            offlineResult,
          })),
        },
      });
      // Every event was processed (the API is idempotent per clientEventId), so the queue can go.
      await removeScans(scans.map((scan) => scan.clientEventId));
      await clearUsedOffline();
      return result;
    },
    onSuccess: (result) => {
      if (!result) return;
      toast.success(t('synced', { accepted: result.accepted, conflicts: result.conflicts }));
      void queryClient.invalidateQueries({ queryKey: ['gate'] });
    },
    // A failure keeps the queue for the next attempt.
    onSettled: () => void refreshQueue(),
  });

  // Sync once whenever the tablet comes back online or new scans are queued.
  const lastAttempt = useRef('');
  useEffect(() => {
    const key = `${online}:${queue.length}`;
    if (!online || queue.length === 0 || lastAttempt.current === key) return;
    lastAttempt.current = key;
    runSync();
  }, [online, queue.length, runSync]);

  async function checkOffline(entry: Entry, clientEventId: string): Promise<Outcome> {
    const cached = bundle.data ?? (await loadBundle(towerId));
    let claims: PassClaims | null = null;
    if ('token' in entry) {
      const keys = Object.fromEntries(
        (cached?.publicKeys ?? []).map((key) => [key.kid, key.publicKey]),
      );
      const verified = await verifyPassToken(entry.token, keys);
      if (!verified.ok) return { result: 'invalid_signature', offline: true };
      claims = verified.claims;
    } else if ('code' in entry && cached) {
      const pass = cached.passes.find((item) => item.code === entry.code);
      if (pass) {
        claims = {
          passId: pass.id,
          towerId: cached.towerId,
          notBefore: Math.floor(Date.parse(pass.validFrom) / 1000),
          expires: Math.floor(Date.parse(pass.validUntil) / 1000),
          entry: pass.entryType === 'multi' ? 'm' : 's',
          visitor: pass.visitorName,
          kid: '',
        };
      }
    }
    if (!claims) return { result: 'unknown', offline: true };

    const decision = decideOffline(claims, {
      towerId,
      now: Date.now(),
      bundle: cached,
      usedOffline: await usedOffline(),
    });
    if (decision.result === 'accepted' && claims.entry === 's')
      await markUsedOffline(claims.passId);
    await enqueueScan({
      clientEventId,
      towerId,
      ...('token' in entry ? { token: entry.token } : {}),
      ...('code' in entry ? { code: entry.code } : {}),
      scannedAt: new Date().toISOString(),
      offlineResult: decision.result,
      visitorName: decision.pass?.visitorName ?? claims.visitor,
    });
    await refreshQueue();
    return {
      result: decision.result,
      visitorName: decision.pass?.visitorName ?? claims.visitor,
      unitNumber: decision.pass?.unitNumber,
      hostName: decision.pass?.hostName,
      offline: true,
    };
  }

  async function check(raw: string): Promise<void> {
    if (!raw.trim() || !towerId) return;
    let entry = parseEntry(raw);
    const clientEventId = crypto.randomUUID();
    if (online) {
      try {
        if ('slug' in entry) {
          entry = { token: (await api<PublicPass>(`/public/passes/${entry.slug}`)).token };
        }
        const result = await api<CheckInResult>('/gate/check-in', {
          method: 'POST',
          body: { towerId, clientEventId, ...entry },
        });
        setOutcome({ ...result, offline: false });
        void queryClient.invalidateQueries({ queryKey: ['gate', 'on-premises'] });
        void queryClient.invalidateQueries({ queryKey: ['gate', 'events'] });
        return;
      } catch (error) {
        if (error instanceof ApiError) {
          setOutcome({
            result: error.status === 404 ? 'unknown' : 'invalid_signature',
            offline: false,
          });
          return;
        }
        // Network failure: decide on the device instead.
      }
    }
    setOutcome(await checkOffline(entry, clientEventId));
  }

  const passesCached = bundle.data?.passes.length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="me-auto">
          <h1 className="font-display text-2xl font-semibold tracking-tight">{t('title')}</h1>
          {towers.length > 1 ? (
            <NativeSelect
              aria-label={t('pickTower')}
              className="mt-1 h-9 w-auto text-sm"
              value={towerId}
              onChange={(event) => setPicked(event.target.value)}
            >
              {towers.map((tower) => (
                <option key={tower.id} value={tower.id}>
                  {nameOf(tower)}
                </option>
              ))}
            </NativeSelect>
          ) : towers[0] ? (
            <p className="text-sm text-muted-foreground">{nameOf(towers[0])}</p>
          ) : null}
        </div>
        <span
          role="status"
          className={cn(
            'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold',
            online ? 'bg-success/15 text-success' : 'bg-warning/20 text-warning',
          )}
        >
          {online ? (
            <WifiIcon className="size-4" aria-hidden />
          ) : (
            <WifiOffIcon className="size-4" aria-hidden />
          )}
          {online ? t('online') : t('offline')}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[var(--warning)]"
            checked={simulateOffline}
            onChange={(event) => setSimulateOffline(event.target.checked)}
          />
          {t('simulateOffline')}
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-4 py-3 text-sm">
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <DatabaseIcon className="size-4" aria-hidden />
          {bundle.data
            ? t('bundle', {
                passes: passesCached,
                time: formatTime(bundle.data.generatedAt, locale),
              })
            : t('noBundle')}
        </span>
        <span className="inline-flex items-center gap-2 font-medium">
          <CloudOffIcon className="size-4 text-muted-foreground" aria-hidden />
          {t('queued', { count: queue.length })}
        </span>
        <Button
          size="sm"
          variant="outline"
          className="ms-auto"
          disabled={!online || syncing || queue.length === 0}
          onClick={() => runSync()}
        >
          <RefreshCwIcon className={cn(syncing && 'animate-spin')} aria-hidden />
          {t('syncNow')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-5">
          {outcome ? (
            <ResultPanel outcome={outcome} onNext={() => setOutcome(null)} />
          ) : (
            <ScanPanel onSubmit={check} />
          )}
          <WalkInCard towerId={towerId} online={online} />
        </div>
        <div className="space-y-5">
          <OnPremisesCard towerId={towerId} online={online} />
          <RecentCard towerId={towerId} online={online} />
        </div>
      </div>
    </div>
  );
}

function ScanPanel({ onSubmit }: { onSubmit: (value: string) => Promise<void> }) {
  const t = useTranslations('gate');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const DetectorClass =
    typeof window === 'undefined'
      ? undefined
      : (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;

  const submitValue = useCallback(
    async (raw: string) => {
      setBusy(true);
      try {
        await onSubmit(raw);
      } finally {
        setBusy(false);
        setValue('');
      }
    },
    [onSubmit],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    void submitValue(value);
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="grid grid-cols-1 gap-4 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-12 grid-cols-1 place-items-center rounded-2xl bg-primary/10 text-primary">
            <ScanLineIcon className="size-6" aria-hidden />
          </span>
          <p className="text-muted-foreground">{t('scanHint')}</p>
        </div>
        {scanning && DetectorClass ? (
          <CameraScanner
            Detector={DetectorClass}
            onCode={(code) => {
              setScanning(false);
              void submitValue(code);
            }}
          />
        ) : null}
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
          <Input
            ref={input}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('codePlaceholder')}
            aria-label={t('codePlaceholder')}
            className="h-16 rounded-2xl px-5 font-mono text-xl tracking-wider"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            dir="ltr"
            autoFocus
          />
          <Button type="submit" size="xl" disabled={busy || !value.trim()}>
            {busy ? <Loader2Icon className="size-5 animate-spin" aria-hidden /> : null}
            {t('check')}
          </Button>
        </form>
        {DetectorClass ? (
          <Button size="lg" variant="outline" onClick={() => setScanning((current) => !current)}>
            <CameraIcon aria-hidden />
            {scanning ? t('stopScan') : t('scan')}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">{t('cameraUnavailable')}</p>
        )}
      </CardContent>
    </Card>
  );
}

function CameraScanner({
  Detector,
  onCode,
}: {
  Detector: DetectorConstructor;
  onCode: (code: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  // Keep the latest callback without restarting the camera on every render.
  const latest = useRef(onCode);
  useEffect(() => {
    latest.current = onCode;
  });
  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    const detector = new Detector({ formats: ['qr_code'] });
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (stopped || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play();
      const tick = async () => {
        if (stopped || !video.current) return;
        const codes = await detector.detect(video.current).catch(() => []);
        if (codes[0]?.rawValue) {
          latest.current(codes[0].rawValue);
          return;
        }
        frame = requestAnimationFrame(() => void tick());
      };
      void tick();
    }
    void start().catch(() => undefined);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [Detector]);
  return (
    <video
      ref={video}
      className="aspect-video w-full rounded-2xl bg-black object-cover"
      muted
      playsInline
    />
  );
}

function ResultPanel({ outcome, onNext }: { outcome: Outcome; onNext: () => void }) {
  const t = useTranslations('gate');
  const tr = useTranslations('gateResult');
  const accepted = outcome.result === 'accepted';
  const warning = ['duplicate', 'already_used', 'not_yet_valid'].includes(outcome.result);
  const Icon = accepted ? CheckCircle2Icon : warning ? CircleAlertIcon : XCircleIcon;
  return (
    <div
      role="alert"
      className={cn(
        'grid grid-cols-1 gap-5 rounded-2xl border-2 p-6 sm:p-8',
        accepted && 'border-success/50 bg-success/10',
        warning && 'border-warning/50 bg-warning/10',
        !accepted && !warning && 'border-destructive/50 bg-destructive/10',
      )}
    >
      <div className="flex items-center gap-4">
        <Icon
          className={cn(
            'size-16 shrink-0',
            accepted ? 'text-success' : warning ? 'text-warning' : 'text-destructive',
          )}
          aria-hidden
        />
        <div>
          <p className="font-display text-3xl font-semibold tracking-tight">{tr(outcome.result)}</p>
          {outcome.visitorName ? <p className="mt-1 text-xl">{outcome.visitorName}</p> : null}
          {outcome.unitNumber ? (
            <p className="text-muted-foreground">
              {t('unit')} {outcome.unitNumber}
              {outcome.hostName ? ` · ${outcome.hostName}` : ''}
            </p>
          ) : null}
        </div>
      </div>
      {outcome.offline ? (
        <p className="inline-flex items-center gap-2 text-sm font-medium">
          <ShieldCheckIcon className="size-4" aria-hidden />
          {t('verifiedOffline')}
        </p>
      ) : null}
      {outcome.flagged ? <Badge tone="warning">{t('flagged')}</Badge> : null}
      <Button size="xl" variant="outline" className="bg-card" onClick={onNext} autoFocus>
        {t('next')}
      </Button>
    </div>
  );
}

function OnPremisesCard({ towerId, online }: { towerId: string; online: boolean }) {
  const t = useTranslations('gate');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['gate', 'on-premises', towerId],
    queryFn: () => api<Visit[]>(`/gate/${towerId}/on-premises`),
    enabled: Boolean(towerId) && online,
    refetchInterval: 60_000,
  });
  const checkOut = useMutation({
    mutationFn: (id: string) => api(`/gate/visits/${id}/check-out`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('checkedOut'));
      void queryClient.invalidateQueries({ queryKey: ['gate', 'on-premises'] });
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          {t('onPremises')}
          {query.data ? <Badge tone="primary">{query.data.length}</Badge> : null}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!online ? (
          <p className="text-sm text-muted-foreground">{t('offlineBadge')}</p>
        ) : (
          <QueryView query={query} loading={<LoadingBlock rows={3} />}>
            {(visits) =>
              visits.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('nobodyInside')}</p>
              ) : (
                <ul className="max-h-96 divide-y overflow-y-auto">
                  {visits.map((visit) => (
                    <li key={visit.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{visit.visitorName}</p>
                        <p className="text-xs text-muted-foreground">
                          {visit.unitNumber} ·{' '}
                          {t('since', { time: formatRelative(visit.enteredAt, locale) })}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={checkOut.isPending}
                        onClick={() => checkOut.mutate(visit.id)}
                      >
                        <LogOutIcon className="rtl:-scale-x-100" aria-hidden />
                        {t('checkOut')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryView>
        )}
      </CardContent>
    </Card>
  );
}

function RecentCard({ towerId, online }: { towerId: string; online: boolean }) {
  const t = useTranslations('gate');
  const tr = useTranslations('gateResult');
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['gate', 'events', towerId, 'recent'],
    queryFn: () => api<GateEvent[]>(`/gate/${towerId}/events`, { query: { limit: 8 } }),
    enabled: Boolean(towerId) && online,
  });
  if (!online) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('recent')}</CardTitle>
      </CardHeader>
      <CardContent>
        <QueryView query={query} loading={<LoadingBlock rows={3} />}>
          {(events) => (
            <ul className="grid grid-cols-1 gap-2.5">
              {events.map((event) => (
                <li key={event.id} className="flex items-center gap-2 text-sm">
                  <span className="tabular shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                    {formatTime(event.scannedAt, locale)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{event.visitorName ?? '—'}</span>
                  {event.offline ? (
                    <WifiOffIcon
                      className="size-3.5 text-muted-foreground"
                      aria-label={t('offlineBadge')}
                    />
                  ) : null}
                  <Badge tone={RESULT_TONES[event.result]}>{tr(event.result)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </CardContent>
    </Card>
  );
}

function WalkInCard({ towerId, online }: { towerId: string; online: boolean }) {
  const t = useTranslations('gate');
  const tp = useTranslations('purpose');
  const [search, setSearch] = useState('');
  const [unit, setUnit] = useState<GateUnit | null>(null);
  const [visitorName, setVisitorName] = useState('');
  const [purpose, setPurpose] = useState<Purpose>('guest');
  const q = useDebounced(search.trim(), 300);
  const units = useQuery({
    queryKey: ['gate', 'units', towerId, q],
    queryFn: () => api<GateUnit[]>(`/gate/${towerId}/units`, { query: { q } }),
    enabled: Boolean(towerId) && online && q.length > 0 && !unit,
  });
  const request = useMutation({
    mutationFn: () =>
      api('/gate/walk-ins', {
        method: 'POST',
        body: { towerId, unitId: unit?.id, visitorName: visitorName.trim(), purpose },
      }),
    onSuccess: () => {
      toast.success(t('requested', { unit: unit?.number ?? '' }));
      setUnit(null);
      setSearch('');
      setVisitorName('');
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : String(error)),
  });

  return (
    <Card>
      <CardHeader>
        <div className="grid gap-1">
          <CardTitle className="flex items-center gap-2">
            <UserPlusIcon className="size-4 text-primary" aria-hidden />
            {t('walkIn')}
          </CardTitle>
          <p className="text-sm text-muted-foreground">{t('walkInHint')}</p>
        </div>
      </CardHeader>
      <CardContent>
        <form
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (unit) request.mutate();
          }}
        >
          <Field label={t('unit')} htmlFor="walkin-unit" className="relative">
            <Input
              id="walkin-unit"
              value={unit ? `${unit.number} · ${unit.residentNames.join(', ')}` : search}
              onChange={(event) => {
                setUnit(null);
                setSearch(event.target.value);
              }}
              placeholder={t('unitSearch')}
              disabled={!online}
              className="h-12"
              autoComplete="off"
            />
            {!unit && units.data && units.data.length > 0 ? (
              <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-xl border bg-popover p-1 shadow-lg">
                {units.data.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      className="w-full cursor-pointer rounded-lg px-3 py-2 text-start text-sm hover:bg-muted"
                      onClick={() => setUnit(option)}
                    >
                      <span className="tabular font-semibold">{option.number}</span>
                      <span className="text-muted-foreground">
                        {' '}
                        · {option.residentNames.join(', ') || '—'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Field>
          <Field label={t('visitorName')} htmlFor="walkin-name">
            <Input
              id="walkin-name"
              value={visitorName}
              onChange={(event) => setVisitorName(event.target.value)}
              disabled={!online}
              required
              minLength={2}
              className="h-12"
            />
          </Field>
          <Field label={t('purpose')} htmlFor="walkin-purpose">
            <NativeSelect
              id="walkin-purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value as Purpose)}
              disabled={!online}
              className="h-12"
            >
              {PURPOSES.map((item) => (
                <option key={item} value={item}>
                  {tp(item)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full"
              disabled={!online || !unit || visitorName.trim().length < 2 || request.isPending}
            >
              {request.isPending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
              {t('request')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
