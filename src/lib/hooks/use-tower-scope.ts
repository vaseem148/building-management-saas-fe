'use client';

import { useLocale } from 'next-intl';
import type { TowerBrief } from '../api/types';
import { useMe } from '../auth/auth-provider';
import { useTower } from '../tower-context';

/**
 * The tower picked in the sidebar, validated against the towers this user may see (a stale
 * choice from another account falls back to "all towers").
 */
export function useTowerScope() {
  const { towerId, setTowerId } = useTower();
  const me = useMe();
  const locale = useLocale();
  const towers = me.data?.towers ?? [];
  const valid = towers.some((tower) => tower.id === towerId) ? towerId : '';
  const nameOf = (tower: Pick<TowerBrief, 'name' | 'nameAr'>) =>
    locale === 'ar' ? tower.nameAr : tower.name;
  return { towerId: valid, setTowerId, towers, me: me.data, nameOf };
}
