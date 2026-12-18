'use client';

import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { api } from './api/client';
import type { Role } from './api/types';
import { useAuth } from './auth/auth-provider';
import { WS_URL } from './config';
import { isManager } from './roles';

export type LiveStatus = 'offline' | 'connecting' | 'live';

export interface RealtimeEvent {
  type: string;
  data: Record<string, unknown>;
  at?: string;
}

type Listener = (event: RealtimeEvent) => void;

interface RealtimeContextValue {
  status: LiveStatus;
  subscribe(listener: Listener): () => void;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  status: 'offline',
  subscribe: () => () => {},
});

/** Which cached queries each event makes stale. */
export function keysFor(type: string): string[][] {
  if (type.startsWith('ticket.')) {
    return [['tickets'], ['ticket'], ['dashboard'], ['tech-dashboard'], ['resident-home']];
  }
  if (type.startsWith('pass.')) return [['passes'], ['gate']];
  if (type.startsWith('gate.') || type === 'visitor.arrived') {
    return [['gate'], ['passes'], ['dashboard'], ['resident-home']];
  }
  if (type.startsWith('walkin.')) return [['walk-ins'], ['gate'], ['resident-home']];
  if (type === 'notice.published') return [['notices'], ['resident-home']];
  return [];
}

function invalidate(queryClient: QueryClient, type: string) {
  for (const queryKey of keysFor(type)) void queryClient.invalidateQueries({ queryKey });
}

/**
 * One WebSocket per signed-in tab. Authenticates with a single-use ticket from REST (browsers
 * cannot send an Authorization header on a socket), reconnects with backoff, and turns server
 * events into cache invalidations and toasts.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const t = useTranslations('live');
  const [status, setStatus] = useState<LiveStatus>('offline');
  const listeners = useRef(new Set<Listener>());
  const role = user?.role;

  const notify = useCallback(
    (event: RealtimeEvent, currentRole: Role | undefined) => {
      const data = event.data;
      const name = String(data.visitorName ?? '');
      const number = String(data.number ?? '');
      if (event.type === 'visitor.arrived' && currentRole === 'resident') {
        toast.success(t('visitorArrived', { name }));
      } else if (event.type === 'walkin.requested' && currentRole === 'resident') {
        toast(t('walkInRequested', { name }), { duration: 10_000 });
      } else if (event.type === 'walkin.decided' && currentRole === 'security_guard') {
        toast(t('walkInDecided', { name, status: String(data.status ?? '') }));
      } else if (event.type === 'notice.published' && currentRole === 'resident') {
        toast(t('noticePublished'));
      } else if (event.type === 'ticket.sla_breached' && isManager(currentRole)) {
        toast.error(t('slaBreached', { number }));
      } else if (event.type === 'gate.conflict' && isManager(currentRole)) {
        toast.warning(t('gateConflict'));
      } else if (event.type === 'ticket.created' && isManager(currentRole)) {
        toast(t('ticketCreated', { number }));
      }
    },
    [t],
  );

  useEffect(() => {
    if (!user) return;
    let socket: WebSocket | null = null;
    let closed = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      attempt += 1;
      timer = setTimeout(() => void connect(), Math.min(30_000, 1_000 * 2 ** attempt));
    };

    const connect = async () => {
      setStatus('connecting');
      try {
        const { ticket } = await api<{ ticket: string }>('/realtime/ticket', { method: 'POST' });
        if (closed) return;
        socket = new WebSocket(`${WS_URL}/api/ws?ticket=${encodeURIComponent(ticket)}`);
        socket.onopen = () => {
          attempt = 0;
          setStatus('live');
        };
        socket.onmessage = (message: MessageEvent<string>) => {
          const event = JSON.parse(message.data) as RealtimeEvent;
          if (event.type === 'hello' || event.type === 'pong' || event.type === 'ping') return;
          invalidate(queryClient, event.type);
          notify(event, role);
          listeners.current.forEach((listener) => listener(event));
        };
        socket.onclose = () => {
          setStatus('offline');
          if (!closed) schedule();
        };
      } catch {
        setStatus('offline');
        if (!closed) schedule();
      }
    };

    void connect();
    return () => {
      closed = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, [user, role, queryClient, notify]);

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = useMemo(() => ({ status, subscribe }), [status, subscribe]);
  return <RealtimeContext value={value}>{children}</RealtimeContext>;
}

export const useRealtime = () => use(RealtimeContext);

/** Runs `listener` for every realtime event while the component is mounted. */
export function useRealtimeEvent(listener: Listener) {
  const { subscribe } = useRealtime();
  const latest = useRef(listener);
  useEffect(() => {
    latest.current = listener;
  });
  useEffect(() => subscribe((event) => latest.current(event)), [subscribe]);
}
