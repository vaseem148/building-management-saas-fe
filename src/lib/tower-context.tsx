'use client';

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from 'react';

const KEY = 'binaya.tower';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const read = () => (typeof window === 'undefined' ? '' : (localStorage.getItem(KEY) ?? ''));

interface TowerContextValue {
  /** '' means every tower the user can see. */
  towerId: string;
  setTowerId(towerId: string): void;
}

const TowerContext = createContext<TowerContextValue>({ towerId: '', setTowerId: () => {} });

export function TowerProvider({ children }: { children: ReactNode }) {
  const towerId = useSyncExternalStore(subscribe, read, () => '');
  const setTowerId = useCallback((next: string) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((listener) => listener());
  }, []);
  const value = useMemo(() => ({ towerId, setTowerId }), [towerId, setTowerId]);
  return <TowerContext value={value}>{children}</TowerContext>;
}

export const useTower = () => use(TowerContext);
