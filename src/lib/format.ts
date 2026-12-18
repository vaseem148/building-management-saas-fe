// Formatting helpers. Dates are shown in Dubai time; Arabic uses Latin digits, as most UAE
// apps do, so numbers in tables and SLA timers stay easy to scan.

export const DUBAI_TZ = 'Asia/Dubai';

export const intlLocale = (locale: string) => (locale === 'ar' ? 'ar-AE-u-nu-latn' : 'en-AE');

const toDate = (value: string | Date) => (typeof value === 'string' ? new Date(value) : value);

export function formatDateTime(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: DUBAI_TZ,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(toDate(value));
}

export function formatDate(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: DUBAI_TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(toDate(value));
}

export function formatTime(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: DUBAI_TZ,
    hour: '2-digit',
    minute: '2-digit',
  }).format(toDate(value));
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

export function formatRelative(value: string | Date, locale: string, now = Date.now()): string {
  const seconds = Math.round((toDate(value).getTime() - now) / 1000);
  const format = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return format.format(Math.trunc(seconds / size), unit);
  }
  return format.format(0, 'minute');
}

export interface Remaining {
  overdue: boolean;
  days: number;
  hours: number;
  minutes: number;
  totalMinutes: number;
}

/** Time left until an SLA deadline (or how long ago it passed). */
export function remaining(dueAt: string | Date, now = Date.now()): Remaining {
  const diff = Math.round((toDate(dueAt).getTime() - now) / 60_000);
  const total = Math.abs(diff);
  return {
    overdue: diff < 0,
    days: Math.floor(total / 1440),
    hours: Math.floor((total % 1440) / 60),
    minutes: total % 60,
    totalMinutes: total,
  };
}

/** Compact duration such as "2d 4h", "3h 15m" or "12m". */
export function compactDuration({ days, hours, minutes }: Remaining): string {
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatAed(amount: number, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency: 'AED',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(value: number, locale: string, digits = 0): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(value);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

/** "15 Dec" for chart axes. */
export function formatDayMonth(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    timeZone: DUBAI_TZ,
  }).format(toDate(value));
}
